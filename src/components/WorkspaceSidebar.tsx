import { type User } from 'firebase/auth';
import { LogOut, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import type { ResearchSession, ResearchStatus } from '../types';
import { filterSessions, formatRelativeDate } from '../utils/research';
import { BrandMark } from './ThemeMarks';

interface WorkspaceSidebarProps {
  user: User;
  sessions: ResearchSession[];
  loading: boolean;
  activeSessionId: string | null;
  searchQuery: string;
  statusFilter: ResearchStatus | 'all';
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSearchChange: (q: string) => void;
  onStatusFilterChange: (s: ResearchStatus | 'all') => void;
  onNewResearch: () => void;
  onSelectSession: (id: string) => void;
  onTogglePin: (session: ResearchSession) => void;
  onRequestDelete: (session: ResearchSession) => void;
  onSignOut: () => void;
}

const FILTERS: { id: ResearchStatus | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'planning', label: 'Plan' },
  { id: 'running', label: 'Active' },
  { id: 'completed', label: 'Done' },
  { id: 'failed', label: 'Failed' },
];

const STATUS_LABELS: Record<ResearchStatus, string> = {
  planning: 'Plan',
  running: 'Running',
  completed: 'Done',
  failed: 'Failed',
};

export function WorkspaceSidebar({
  user,
  sessions,
  loading,
  activeSessionId,
  searchQuery,
  statusFilter,
  mobileOpen,
  onCloseMobile,
  onSearchChange,
  onStatusFilterChange,
  onNewResearch,
  onSelectSession,
  onTogglePin,
  onRequestDelete,
  onSignOut,
}: WorkspaceSidebarProps) {
  const { pinned, recent } = filterSessions(sessions, {
    query: searchQuery,
    status: statusFilter,
  });

  const renderItem = (session: ResearchSession) => {
    const active = session.id === activeSessionId;
    return (
      <div
        key={session.id}
        className={`group flex items-start gap-2 mx-2.5 my-1 px-3 py-2.5 rounded-[14px] border transition-[background-color,border-color,transform] duration-150 hover:translate-x-0.5 ${
          active
            ? 'bg-[#F4F899] border-[#111111]'
            : 'border-transparent hover:bg-white/75 hover:border-[#CFC7B8]'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onSelectSession(session.id);
            onCloseMobile();
          }}
          className="flex-1 min-w-0 text-left cursor-pointer"
        >
          <p className="text-[13px] font-semibold text-[#111111] leading-snug truncate">
            {session.title}
          </p>
          <p className="text-[11px] font-mono text-[#5C574E] mt-1 tabular-nums truncate">
            {STATUS_LABELS[session.status]} · {formatRelativeDate(session.updatedAtMs)}
            {session.sourceCount > 0 ? ` · ${session.sourceCount} src` : ''}
          </p>
        </button>

        <div className="flex items-center gap-0.5 shrink-0 opacity-75 group-hover:opacity-100">
          <button
            type="button"
            onClick={() => onTogglePin(session)}
            aria-label={session.pinned ? `Unpin ${session.title}` : `Pin ${session.title}`}
            className="p-1.5 rounded-full hover:bg-black/10 cursor-pointer"
          >
            <Pin
              className={`w-3.5 h-3.5 ${session.pinned ? 'fill-[#111111] text-[#111111]' : 'text-[#5C574E]'}`}
            />
          </button>
          <button
            type="button"
            onClick={() => onRequestDelete(session)}
            aria-label={`Delete ${session.title}`}
            className="p-1.5 rounded-full hover:bg-[#F25C1F]/25 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-[#5C574E] hover:text-[#111111]" />
          </button>
        </div>
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#E7E1D6]">
      <div className="h-[68px] px-4 border-b border-[#CFC7B8] flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewResearch();
            onCloseMobile();
          }}
          className="group inline-flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-[#111111] whitespace-nowrap cursor-pointer"
        >
          <BrandMark className="w-5 h-5" />
          <span>Proofdesk</span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 rounded-full border-[1.5px] border-[#111111] bg-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 space-y-3 border-b border-[#CFC7B8] shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewResearch();
            onCloseMobile();
          }}
          className="theme-btn w-full bg-[#111111] hover:bg-[#2A2A27] text-white text-sm font-medium py-2.5 px-4 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Research
        </button>

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-[#5C574E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="sidebar-search" className="sr-only">
            Search briefs
          </label>
          <input
            id="sidebar-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search library..."
            className="theme-input rounded-full w-full pl-9 pr-3 py-2 text-xs bg-white"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-0.5" role="tablist" aria-label="Filter by status">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === f.id}
              onClick={() => onStatusFilterChange(f.id)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-full border border-[#111111] whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-[#111111] text-[#F4F899]'
                  : 'bg-white text-[#111111] hover:bg-[#F3EFE8]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {loading ? (
          <div className="p-3 space-y-2.5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 bg-white/60 animate-pulse rounded-[14px]" />
            ))}
          </div>
        ) : pinned.length === 0 && recent.length === 0 ? (
          <div className="p-5 text-center space-y-1.5">
            <p className="text-xs font-semibold text-[#111111]">
              {sessions.length === 0 ? 'No saved briefs yet' : 'No matching briefs'}
            </p>
            <p className="text-xs text-[#5C574E]">
              {sessions.length === 0
                ? 'Start a brief and it will sync here automatically.'
                : 'Try clearing your search or status filter.'}
            </p>
          </div>
        ) : (
          <>
            {pinned.length > 0 && (
              <div className="mb-2">
                <p className="px-4 py-1 text-[11px] font-medium text-[#5C574E]">Pinned</p>
                {pinned.map(renderItem)}
              </div>
            )}
            {recent.length > 0 && (
              <div>
                <p className="px-4 py-1 text-[11px] font-medium text-[#5C574E]">Recent</p>
                {recent.map(renderItem)}
              </div>
            )}
          </>
        )}
      </div>

      <div className="p-3 border-t border-[#CFC7B8] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Account avatar'}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full border-[1.5px] border-[#111111] object-cover shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full border-[1.5px] border-[#111111] bg-[#F25C1F] text-white font-semibold text-xs flex items-center justify-center shrink-0">
              {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#111111] truncate">
              {user.displayName || 'Researcher'}
            </p>
            <p className="text-[11px] text-[#5C574E] truncate">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          aria-label="Sign out"
          title="Sign out"
          className="p-2 rounded-full border-[1.5px] border-[#111111] bg-white hover:bg-[#F4F899] transition-colors shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="px-3 py-2 border-t border-[#CFC7B8] bg-[#E7E1D6] text-center shrink-0">
        <p className="font-display text-[11px] font-medium tracking-normal text-[#5C574E]">
          Made by <span className="font-semibold text-[#111111]">Nirmalya</span> with{' '}
          <span role="img" aria-label="love">
            ❤️
          </span>
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[272px] shrink-0 border-r-[1.5px] border-[#111111] h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={onCloseMobile}
            className="anim-backdrop fixed inset-0 bg-black/40 cursor-pointer"
          />
          <aside className="anim-drawer relative z-10 w-[290px] max-w-[85vw] h-full border-r-[1.5px] border-[#111111]">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
