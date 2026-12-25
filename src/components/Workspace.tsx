import { useEffect, useRef, useState, type FormEvent } from 'react';
import { type User } from 'firebase/auth';
import {
  AlertTriangle,
  Copy,
  Download,
  FileText,
  Globe,
  Menu,
  Pin,
  Printer,
  RotateCcw,
  Send,
  Square,
} from 'lucide-react';
import {
  appendTurnDoc,
  createSessionDoc,
  deleteSessionCascade,
  fetchReportDoc,
  fetchTurns,
  saveReportDoc,
  signOutUser,
  subscribeSessions,
  updateSessionMeta,
  updateSessionPlan,
  updateSessionProgress,
} from '../lib/firebase';
import { requestFollowUp, requestResearchPlan, streamResearchExecution } from '../lib/api';
import {
  EMPTY_PLAN,
  type ResearchMode,
  type ResearchPlan,
  type ResearchSession,
  type ResearchSource,
  type ResearchStatus,
  type ResearchTool,
  type SessionTurn,
  type TraceEvent,
} from '../types';
import {
  buildSessionTitle,
  dedupeSources,
  formatErrorForUser,
  formatRelativeDate,
} from '../utils/research';
import { BriefComposer } from './BriefComposer';
import { MarkdownReport } from './MarkdownReport';
import { PlanCard } from './PlanCard';
import { TracePanel } from './TracePanel';
import { WorkspaceSidebar } from './WorkspaceSidebar';

interface WorkspaceProps {
  user: User;
  onNotify: (msg: string) => void;
}

const EMPTY_ART = '/src/assets/images/empty_brief_art_1798192876009.jpg';

export function Workspace({ user, onNotify }: WorkspaceProps) {
  const [sessions, setSessions] = useState<ResearchSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ResearchStatus | 'all'>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [liveMarkdown, setLiveMarkdown] = useState('');
  const [liveSources, setLiveSources] = useState<ResearchSource[]>([]);
  const [liveTrace, setLiveTrace] = useState<TraceEvent[]>([]);
  const [turns, setTurns] = useState<SessionTurn[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [viewTab, setViewTab] = useState<'report' | 'trace'>('report');

  const [busy, setBusy] = useState(false);
  const [runningStream, setRunningStream] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');
  const [confirmDeleteSession, setConfirmDeleteSession] = useState<ResearchSession | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  const [followUpText, setFollowUpText] = useState('');
  const [followUpWeb, setFollowUpWeb] = useState(true);
  const [followUpBusy, setFollowUpBusy] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const [emptyImgFailed, setEmptyImgFailed] = useState(false);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  useEffect(() => {
    setLoadingSessions(true);
    const unsub = subscribeSessions(
      user.uid,
      (list) => {
        setSessions(list);
        setLoadingSessions(false);
      },
      (err) => {
        setLoadingSessions(false);
        setWorkspaceError(formatErrorForUser(err));
      },
    );
    return () => unsub();
  }, [user.uid]);

  useEffect(() => {
    if (!activeSessionId || runningStream) return;
    let cancelled = false;
    setLoadingDetail(true);
    setWorkspaceError('');
    setEditingTitle(false);

    Promise.all([
      fetchReportDoc(user.uid, activeSessionId),
      fetchTurns(user.uid, activeSessionId),
    ])
      .then(([report, turnDocs]) => {
        if (cancelled) return;
        setLiveMarkdown(report?.markdown ?? '');
        setLiveSources(report?.sources ?? []);
        setTurns(turnDocs);
        const storedTrace: TraceEvent[] = turnDocs
          .filter((t) => t.kind === 'trace')
          .map((t, idx) => {
            const parts = t.content.split(' — ');
            return {
              id: t.id || `trace-${idx}`,
              type: 'status',
              label: parts[0] || 'Step',
              detail: parts.slice(1).join(' — ') || undefined,
              timestamp: t.createdAtMs,
            };
          });
        setLiveTrace(storedTrace);
      })
      .catch((err) => {
        if (!cancelled) setWorkspaceError(formatErrorForUser(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeSessionId, user.uid, runningStream]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const stopActiveStream = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setRunningStream(false);
    setBusy(false);
  };

  const runResearchStream = async (params: {
    sessionId: string;
    prompt: string;
    mode: ResearchMode;
    tools: ResearchTool[];
    plan: ResearchPlan;
  }) => {
    stopActiveStream();
    const controller = new AbortController();
    abortRef.current = controller;

    setRunningStream(true);
    setBusy(true);
    setWorkspaceError('');
    setLiveMarkdown('');
    setLiveSources([]);
    setLiveTrace([]);
    setViewTab('trace');

    await updateSessionProgress(user.uid, params.sessionId, {
      status: 'running',
      plan: params.plan,
      stepCount: 0,
      sourceCount: 0,
      errorMessage: '',
    });

    const localTrace: TraceEvent[] = [];
    let streamedText = '';
    let latestPlan = params.plan;

    try {
      await streamResearchExecution(
        {
          prompt: params.prompt,
          mode: params.mode,
          tools: params.tools,
          plan: params.plan,
        },
        {
          onTrace: (event) => {
            localTrace.push(event);
            setLiveTrace((prev) => [...prev, event]);
          },
          onPlan: (generatedPlan) => {
            latestPlan = generatedPlan;
            updateSessionPlan(user.uid, params.sessionId, generatedPlan, 'running').catch(() => {});
          },
          onReportDelta: (delta) => {
            if (!streamedText) {
              setViewTab('report');
            }
            streamedText += delta;
            setLiveMarkdown(streamedText);
          },
          onSources: (sources) => {
            setLiveSources(sources);
          },
          onComplete: async (result) => {
            const finalMarkdown = result.markdown || streamedText;
            setLiveMarkdown(finalMarkdown);
            setLiveSources(result.sources);
            setRunningStream(false);
            setBusy(false);
            setViewTab('report');

            try {
              await saveReportDoc(user.uid, params.sessionId, {
                markdown: finalMarkdown,
                summary: result.summary,
                sources: result.sources,
              });

              const compactSummary = localTrace
                .slice(-12)
                .map((t) => (t.detail ? `${t.label} — ${t.detail}` : t.label));
              for (const line of compactSummary.slice(0, 8)) {
                await appendTurnDoc(user.uid, params.sessionId, {
                  role: 'assistant',
                  kind: 'trace',
                  content: line,
                });
              }

              await updateSessionProgress(user.uid, params.sessionId, {
                status: 'completed',
                plan: latestPlan,
                stepCount: result.stepCount,
                sourceCount: result.sources.length,
                errorMessage: '',
              });
              onNotify('Report saved to your cloud library.');
            } catch (saveErr) {
              setWorkspaceError(formatErrorForUser(saveErr));
            }
          },
          onError: async (message) => {
            setRunningStream(false);
            setBusy(false);
            setWorkspaceError(message);
            await updateSessionProgress(user.uid, params.sessionId, {
              status: 'failed',
              stepCount: localTrace.length,
              sourceCount: 0,
              errorMessage: message,
            }).catch(() => {});
          },
        },
        controller.signal,
      );
    } catch (err) {
      if (controller.signal.aborted) {
        onNotify('Research run stopped.');
        await updateSessionProgress(user.uid, params.sessionId, {
          status: 'failed',
          stepCount: localTrace.length,
          sourceCount: 0,
          errorMessage: 'Stopped by user.',
        }).catch(() => {});
      } else {
        const message = formatErrorForUser(err);
        setWorkspaceError(message);
        await updateSessionProgress(user.uid, params.sessionId, {
          status: 'failed',
          stepCount: localTrace.length,
          sourceCount: 0,
          errorMessage: message,
        }).catch(() => {});
      }
      setRunningStream(false);
      setBusy(false);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  const handleStartBrief = async (payload: {
    prompt: string;
    mode: ResearchMode;
    collaborativePlanning: boolean;
    tools: ResearchTool[];
  }) => {
    setBusy(true);
    setWorkspaceError('');

    try {
      const initialTitle = buildSessionTitle(payload.prompt);
      const sessionId = await createSessionDoc(user.uid, {
        title: initialTitle,
        prompt: payload.prompt,
        status: payload.collaborativePlanning ? 'planning' : 'running',
        mode: payload.mode,
        collaborativePlanning: payload.collaborativePlanning,
        tools: payload.tools,
        plan: EMPTY_PLAN,
      });

      setActiveSessionId(sessionId);
      setLiveMarkdown('');
      setLiveSources([]);
      setLiveTrace([]);
      setTurns([]);

      if (payload.collaborativePlanning) {
        const { title, plan } = await requestResearchPlan({
          prompt: payload.prompt,
          mode: payload.mode,
        });
        await updateSessionProgress(user.uid, sessionId, {
          status: 'planning',
          title,
          plan,
          stepCount: 1,
          sourceCount: 0,
          errorMessage: '',
        });
        await appendTurnDoc(user.uid, sessionId, {
          role: 'assistant',
          kind: 'plan',
          content: `Plan created: ${plan.objective}`,
        });
        setBusy(false);
      } else {
        await runResearchStream({
          sessionId,
          prompt: payload.prompt,
          mode: payload.mode,
          tools: payload.tools,
          plan: EMPTY_PLAN,
        });
      }
    } catch (err) {
      setWorkspaceError(formatErrorForUser(err));
      setBusy(false);
    }
  };

  const handleRefinePlan = async (feedback: string) => {
    if (!activeSession) return;
    setBusy(true);
    setWorkspaceError('');
    try {
      const { title, plan } = await requestResearchPlan({
        prompt: activeSession.prompt,
        mode: activeSession.mode,
        previousPlan: activeSession.plan,
        feedback,
      });
      await updateSessionProgress(user.uid, activeSession.id, {
        status: 'planning',
        title,
        plan,
        stepCount: activeSession.stepCount + 1,
        sourceCount: 0,
        errorMessage: '',
      });
      await appendTurnDoc(user.uid, activeSession.id, {
        role: 'user',
        kind: 'refinement',
        content: feedback,
      });
      onNotify('Plan updated.');
    } catch (err) {
      setWorkspaceError(formatErrorForUser(err));
    } finally {
      setBusy(false);
    }
  };

  const handleApprovePlan = async () => {
    if (!activeSession) return;
    await runResearchStream({
      sessionId: activeSession.id,
      prompt: activeSession.prompt,
      mode: activeSession.mode,
      tools: activeSession.tools,
      plan: activeSession.plan,
    });
  };

  const handleFollowUp = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeSession || !followUpText.trim()) return;
    const question = followUpText.trim();
    setFollowUpBusy(true);
    setWorkspaceError('');

    const priorFollowUps = turns
      .filter((t) => t.kind === 'followup')
      .map((t) => ({ role: t.role, content: t.content }));

    try {
      const userTurnId = await appendTurnDoc(user.uid, activeSession.id, {
        role: 'user',
        kind: 'followup',
        content: question,
      });
      setTurns((prev) => [
        ...prev,
        {
          id: userTurnId,
          ownerId: user.uid,
          sessionId: activeSession.id,
          role: 'user',
          kind: 'followup',
          content: question,
          createdAtMs: Date.now(),
        },
      ]);
      setFollowUpText('');

      const res = await requestFollowUp({
        question,
        reportMarkdown: liveMarkdown,
        history: priorFollowUps,
        useWebSearch: followUpWeb,
      });

      const assistantTurnId = await appendTurnDoc(user.uid, activeSession.id, {
        role: 'assistant',
        kind: 'followup',
        content: res.answer,
      });
      setTurns((prev) => [
        ...prev,
        {
          id: assistantTurnId,
          ownerId: user.uid,
          sessionId: activeSession.id,
          role: 'assistant',
          kind: 'followup',
          content: res.answer,
          createdAtMs: Date.now(),
        },
      ]);

      if (res.sources.length > 0) {
        const merged = dedupeSources([...liveSources, ...res.sources]);
        setLiveSources(merged);
        await saveReportDoc(user.uid, activeSession.id, {
          markdown: liveMarkdown,
          summary: liveMarkdown.slice(0, 400),
          sources: merged,
        });
      }
    } catch (err) {
      setWorkspaceError(formatErrorForUser(err));
    } finally {
      setFollowUpBusy(false);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!liveMarkdown) return;
    try {
      await navigator.clipboard.writeText(liveMarkdown);
      onNotify('Copied report Markdown to clipboard.');
    } catch {
      onNotify('Could not access clipboard.');
    }
  };

  const handleDownloadMarkdown = () => {
    if (!liveMarkdown || !activeSession) return;
    const blob = new Blob([`# ${activeSession.title}\n\n${liveMarkdown}`], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = activeSession.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60);
    a.href = url;
    a.download = `${safeName || 'proofdesk-report'}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleRenameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeSession || !titleDraft.trim()) return;
    try {
      await updateSessionMeta(user.uid, activeSession.id, { title: titleDraft.trim() });
      setEditingTitle(false);
      onNotify('Brief renamed.');
    } catch (err) {
      setWorkspaceError(formatErrorForUser(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteSession) return;
    const targetId = confirmDeleteSession.id;
    setConfirmDeleteSession(null);
    try {
      await deleteSessionCascade(user.uid, targetId);
      if (activeSessionId === targetId) {
        stopActiveStream();
        setActiveSessionId(null);
        setLiveMarkdown('');
        setLiveSources([]);
        setLiveTrace([]);
        setTurns([]);
      }
      onNotify('Brief deleted.');
    } catch (err) {
      setWorkspaceError(formatErrorForUser(err));
    }
  };

  const followUpTurns = turns.filter((t) => t.kind === 'followup');

  return (
    <div className="min-h-screen flex bg-[#FFFFFF] text-[#111111]">
      <WorkspaceSidebar
        user={user}
        sessions={sessions}
        loading={loadingSessions}
        activeSessionId={activeSessionId}
        searchQuery={searchQuery}
        statusFilter={statusFilter}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSearchChange={setSearchQuery}
        onStatusFilterChange={setStatusFilter}
        onNewResearch={() => {
          if (runningStream) return;
          setActiveSessionId(null);
          setWorkspaceError('');
          setLiveMarkdown('');
          setLiveSources([]);
          setLiveTrace([]);
          setTurns([]);
        }}
        onSelectSession={(id) => {
          if (runningStream && id !== activeSessionId) {
            stopActiveStream();
          }
          setActiveSessionId(id);
        }}
        onTogglePin={async (s) => {
          try {
            await updateSessionMeta(user.uid, s.id, { pinned: !s.pinned });
          } catch (err) {
            setWorkspaceError(formatErrorForUser(err));
          }
        }}
        onRequestDelete={(s) => setConfirmDeleteSession(s)}
        onSignOut={() => {
          stopActiveStream();
          signOutUser().catch(() => {});
        }}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Capsule Top Header */}
        <header className="no-print sticky top-0 z-20 bg-[#FFFFFF]/95 backdrop-blur-sm px-4 md:px-6 pt-3 pb-2">
          <div className="h-[52px] px-4 rounded-full bg-[#E7E1D6] border-[1.5px] border-[#111111] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open library sidebar"
                className="lg:hidden p-1.5 rounded-full border-[1.25px] border-[#111111] bg-white cursor-pointer shrink-0"
              >
                <Menu className="w-4 h-4" />
              </button>

              <p className="text-[13px] font-medium text-[#5C574E] truncate">
                <span className="text-[#111111] font-semibold">Library</span>
                <span aria-hidden="true"> / </span>
                <span>{activeSession ? activeSession.title : 'New Research'}</span>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {runningStream && (
                <button
                  type="button"
                  onClick={stopActiveStream}
                  className="theme-btn bg-[#F25C1F] text-white text-xs font-medium px-3.5 py-1.5 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                  Stop Run
                </button>
              )}

              {activeSession && liveMarkdown && !runningStream && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyMarkdown}
                    className="hidden sm:inline-flex theme-btn bg-white text-[#111111] text-xs font-medium px-3.5 py-1.5 items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMarkdown}
                    className="theme-btn bg-[#F4F899] hover:bg-[#EDF374] text-[#111111] text-xs font-semibold px-3.5 py-1.5 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export
                  </button>
                </>
              )}
            </div>
          </div>
          {runningStream && (
            <div className="px-6 mt-1.5" aria-hidden="true">
              <div className="stream-shimmer h-[3px] w-full rounded-full bg-[#111111]/12" />
            </div>
          )}
        </header>

        <main className="flex-1 px-4 md:px-8 py-6 max-w-[1160px] w-full mx-auto space-y-6">
          {workspaceError && (
            <div
              role="alert"
              className="anim-pop theme-card-sm bg-[#F25C1F]/15 p-4 flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#C2410C] shrink-0 mt-0.5" />
                <p className="text-sm font-medium text-[#111111]">{workspaceError}</p>
              </div>
              <button
                type="button"
                onClick={() => setWorkspaceError('')}
                className="text-xs font-semibold underline whitespace-nowrap cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {confirmDeleteSession && (
            <div
              role="dialog"
              aria-label="Confirm deletion"
              className="anim-pop theme-card-sm bg-[#F4F899] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <p className="text-sm font-semibold">
                Delete &ldquo;{confirmDeleteSession.title}&rdquo; and all saved turns?
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteSession(null)}
                  className="theme-btn bg-white text-xs font-medium px-4 py-1.5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="theme-btn bg-[#F25C1F] text-white text-xs font-medium px-4 py-1.5 cursor-pointer"
                >
                  Delete Brief
                </button>
              </div>
            </div>
          )}

          {!activeSession ? (
            <div key="new-brief" className="anim-tab-enter space-y-8">
              <BriefComposer busy={busy} onSubmit={handleStartBrief} />
              {!loadingSessions && sessions.length === 0 && (
                <div className="anim-fade-up [--d:260ms] theme-card-sand max-w-3xl mx-auto p-5 flex flex-col sm:flex-row items-center gap-5">
                  {!emptyImgFailed && (
                    <img
                      src={EMPTY_ART}
                      alt="Open field notebook and magnifying glass illustration"
                      referrerPolicy="no-referrer"
                      onError={() => setEmptyImgFailed(true)}
                      className="w-20 h-20 rounded-full object-cover border-[1.5px] border-[#111111] shrink-0"
                    />
                  )}
                  <div className="space-y-1 text-center sm:text-left">
                    <h2 className="font-display text-base font-medium">
                      Your cloud research library is ready
                    </h2>
                    <p className="text-sm text-[#5C574E]">
                      Every brief, approved plan, source citation, and follow-up question saves
                      privately to your Google account.
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div key={activeSession.id} className="anim-tab-enter space-y-6">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-4 border-b border-[#CFC7B8]">
                <div className="space-y-2 min-w-0 flex-1">
                  {editingTitle ? (
                    <form onSubmit={handleRenameSubmit} className="flex items-center gap-2">
                      <label htmlFor="rename-brief" className="sr-only">
                        Rename brief
                      </label>
                      <input
                        id="rename-brief"
                        value={titleDraft}
                        onChange={(e) => setTitleDraft(e.target.value)}
                        maxLength={160}
                        className="theme-input rounded-full px-4 py-1.5 text-lg font-medium w-full max-w-lg bg-white"
                      />
                      <button
                        type="submit"
                        className="theme-btn bg-[#F4F899] text-xs font-semibold px-4 py-2 cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTitle(false)}
                        className="theme-btn bg-white text-xs font-medium px-4 py-2 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-start gap-3">
                      <h1 className="font-display text-2xl md:text-3xl font-medium tracking-tight">
                        {activeSession.title}
                      </h1>
                      <button
                        type="button"
                        onClick={() => {
                          setTitleDraft(activeSession.title);
                          setEditingTitle(true);
                        }}
                        className="no-print text-xs font-medium text-[#5C574E] underline hover:text-[#111111] mt-2 whitespace-nowrap cursor-pointer"
                      >
                        Rename
                      </button>
                    </div>
                  )}

                  <p className="text-xs font-mono text-[#5C574E] tabular-nums">
                    {activeSession.status === 'planning'
                      ? 'Planning'
                      : activeSession.status === 'running' || runningStream
                        ? 'Running'
                        : activeSession.status === 'completed'
                          ? 'Completed'
                          : 'Failed'}
                    {' · '}
                    {activeSession.mode === 'deep' ? 'Deep mode' : 'Standard mode'}
                    {' · '}
                    {formatRelativeDate(activeSession.updatedAtMs)}
                    {liveSources.length > 0 ? ` · ${liveSources.length} sources` : ''}
                  </p>
                </div>

                <div className="no-print flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateSessionMeta(user.uid, activeSession.id, { pinned: !activeSession.pinned })
                    }
                    className={`theme-btn text-xs font-medium px-3.5 py-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      activeSession.pinned ? 'bg-[#F4F899]' : 'bg-white'
                    }`}
                  >
                    <Pin className={`w-3.5 h-3.5 ${activeSession.pinned ? 'fill-current' : ''}`} />
                    {activeSession.pinned ? 'Pinned' : 'Pin'}
                  </button>
                  {liveMarkdown && (
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="theme-btn bg-white text-xs font-medium px-3.5 py-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print
                    </button>
                  )}
                </div>
              </div>

              <p className="text-sm text-[#2C2A26] leading-relaxed bg-[#F3EFE8] rounded-[16px] px-4 py-3 border border-[#CFC7B8]">
                <strong className="text-[#111111]">Brief:</strong> {activeSession.prompt}
              </p>

              {loadingDetail && !runningStream ? (
                <div className="space-y-4 py-4">
                  <div className="h-8 bg-[#E7E1D6] animate-pulse rounded-[12px] w-2/3" />
                  <div className="h-24 bg-[#E7E1D6] animate-pulse rounded-[16px]" />
                  <div className="h-40 bg-[#E7E1D6] animate-pulse rounded-[16px]" />
                </div>
              ) : activeSession.status === 'planning' && !runningStream ? (
                activeSession.plan.angles.length > 0 ? (
                  <PlanCard
                    plan={activeSession.plan}
                    busy={busy}
                    onRefine={handleRefinePlan}
                    onApprove={handleApprovePlan}
                  />
                ) : (
                  <div className="theme-card p-8 text-center space-y-4">
                    <p className="text-base font-medium">
                      {busy ? 'Drafting investigation plan...' : 'No plan generated yet'}
                    </p>
                    {!busy && (
                      <button
                        type="button"
                        onClick={() => handleRefinePlan('Create a concise research plan.')}
                        className="theme-btn bg-[#F4F899] text-sm font-semibold px-5 py-2.5 cursor-pointer"
                      >
                        Draft Plan
                      </button>
                    )}
                  </div>
                )
              ) : (
                <>
                  {activeSession.status === 'failed' && !runningStream && (
                    <div className="anim-pop theme-card-sm bg-[#F25C1F]/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <p className="text-sm font-medium">
                        {activeSession.errorMessage || 'This research run did not finish.'}
                      </p>
                      <button
                        type="button"
                        onClick={handleApprovePlan}
                        className="theme-btn bg-[#F4F899] text-xs font-semibold px-4 py-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Retry Run
                      </button>
                    </div>
                  )}

                  <div className="lg:hidden flex items-center gap-2 no-print" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewTab === 'report'}
                      onClick={() => setViewTab('report')}
                      className={`theme-btn px-4 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                        viewTab === 'report' ? 'bg-[#F4F899]' : 'bg-white'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Report
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewTab === 'trace'}
                      onClick={() => setViewTab('trace')}
                      className={`theme-btn px-4 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                        viewTab === 'trace' ? 'bg-[#E7E1D6]' : 'bg-white'
                      }`}
                    >
                      Trace & Sources ({liveSources.length})
                    </button>
                  </div>

                  <div className="grid lg:grid-cols-12 gap-6 items-start">
                    <div
                      className={`lg:col-span-8 space-y-8 ${
                        viewTab === 'trace' ? 'hidden lg:block' : 'block'
                      }`}
                    >
                      <section className="theme-card p-6 md:p-8 min-h-[260px] overflow-hidden">
                        {liveMarkdown ? (
                          <MarkdownReport markdown={liveMarkdown} />
                        ) : runningStream ? (
                          <div className="space-y-4 py-8">
                            <div className="stream-shimmer h-2 w-40 rounded-full bg-[#111111]/12" aria-hidden="true" />
                            <p className="font-display text-lg font-medium">
                              Investigating sources across angles...
                            </p>
                            <p className="text-sm text-[#5C574E]">
                              Your cited report will stream here as soon as synthesis starts. Follow
                              live search activity in the trace panel.
                            </p>
                          </div>
                        ) : (
                          <p className="text-sm text-[#5C574E] py-6">
                            No report text saved for this brief yet.
                          </p>
                        )}
                      </section>

                      {liveMarkdown && !runningStream && (
                        <section className="no-print space-y-5 pt-2">
                          <h2 className="font-display text-xl font-medium tracking-tight border-b border-[#CFC7B8] pb-2">
                            Ask a follow-up question
                          </h2>

                          {followUpTurns.length > 0 && (
                            <div className="space-y-4">
                              {followUpTurns.map((t) => (
                                <div
                                  key={t.id}
                                  className={`anim-trace-in p-4 rounded-[18px] border-[1.5px] border-[#111111] ${
                                    t.role === 'user' ? 'bg-[#E7E1D6] ml-8' : 'bg-white mr-4'
                                  }`}
                                >
                                  <p className="text-[11px] font-medium text-[#5C574E] mb-1.5">
                                    {t.role === 'user' ? 'You' : 'Proofdesk'}
                                  </p>
                                  {t.role === 'user' ? (
                                    <p className="text-sm font-medium">{t.content}</p>
                                  ) : (
                                    <MarkdownReport markdown={t.content} compact />
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          <form onSubmit={handleFollowUp} className="space-y-3">
                            <label htmlFor="followup-input" className="sr-only">
                              Follow-up question
                            </label>
                            <textarea
                              id="followup-input"
                              rows={3}
                              value={followUpText}
                              onChange={(e) => setFollowUpText(e.target.value)}
                              maxLength={2000}
                              placeholder="Ask to expand a section, verify a claim, or rewrite findings as an executive memo..."
                              className="theme-input w-full p-3.5 text-sm bg-[#F3EFE8]/60 focus:bg-white"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <button
                                type="button"
                                aria-pressed={followUpWeb}
                                onClick={() => setFollowUpWeb((v) => !v)}
                                className={`theme-btn px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                                  followUpWeb ? 'bg-[#F4F899]' : 'bg-white text-[#5C574E]'
                                }`}
                              >
                                <Globe className="w-3.5 h-3.5" />
                                Include web search
                              </button>
                              <button
                                type="submit"
                                disabled={followUpBusy || !followUpText.trim()}
                                className="theme-btn bg-[#111111] hover:bg-[#2A2A27] text-white text-sm font-medium px-5 py-2 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" />
                                {followUpBusy ? 'Answering...' : 'Ask Follow-Up'}
                              </button>
                            </div>
                          </form>
                        </section>
                      )}
                    </div>

                    <aside
                      className={`lg:col-span-4 lg:sticky lg:top-[84px] ${
                        viewTab === 'report' ? 'hidden lg:block' : 'block'
                      }`}
                    >
                      <TracePanel
                        trace={liveTrace}
                        sources={liveSources}
                        running={runningStream}
                      />
                    </aside>
                  </div>
                </>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
