import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  buildSessionTitle,
  clampPlan,
  dedupeSources,
  extractJsonObject,
  extractMarkdownLinks,
  extractSourcesFromSteps,
  extractSummaryFromMarkdown,
  formatErrorForUser,
  sanitizeTools,
  truncate,
} from './src/utils/research';
import { SCHEMA_LIMITS, type ResearchMode, type ResearchPlan, type ResearchSource } from './src/types';

// Free-tier models used across all research steps (zero paid-only models)
const RESEARCH_MODEL = 'gemini-helium';
const PLAN_MODEL = 'gemini-3.5-flash-lite';

const app = express();
app.use(express.json({ limit: '1mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function loadFirebaseProjectId(): string {
  try {
    const configPath = path.resolve('firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
      if (raw.projectId && raw.projectId !== 'remixed-project-id') {
        return raw.projectId;
      }
    }
  } catch (err) {
    console.warn('Could not read firebase-applet-config.json:', err);
  }
  return process.env.FIREBASE_PROJECT_ID || '';
}

const projectId = loadFirebaseProjectId();
const adminApp = getApps().length
  ? getApp()
  : projectId
    ? initializeApp({ projectId })
    : initializeApp();

interface AuthedRequest extends Request {
  uid?: string;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in with Google.' });
      return;
    }
    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      res.status(401).json({ error: 'Missing authentication token.' });
      return;
    }
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    if (!decoded.uid) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }
    req.uid = decoded.uid;
    next();
  } catch (err) {
    console.error('Auth verification failed:', err instanceof Error ? err.message : err);
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}

function sendSse(res: Response, event: string, data: Record<string, unknown>) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function extractAllModelText(steps: unknown): string {
  if (!Array.isArray(steps)) return '';
  let out = '';
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as { type?: string; content?: Array<{ type?: string; text?: string }> };
    if (s.type === 'model_output' && Array.isArray(s.content)) {
      for (const part of s.content) {
        if (part.type === 'text' && typeof part.text === 'string') {
          out += part.text;
        }
      }
    }
  }
  return out;
}

async function generatePlan(params: {
  prompt: string;
  mode: ResearchMode;
  previousPlan?: ResearchPlan;
  feedback?: string;
}): Promise<{ title: string; plan: ResearchPlan }> {
  const angleCount = params.mode === 'deep' ? 4 : 3;
  const revisionContext =
    params.previousPlan && params.feedback
      ? `\n\nPREVIOUS PLAN:\n${JSON.stringify(params.previousPlan)}\n\nUSER REVISION FEEDBACK:\n${params.feedback}\n\nRevise the plan carefully to incorporate every point of the user's feedback.`
      : '';

  const requestPayload = {
    store: false,
    system_instruction:
      'You are Proofdesk, a pragmatic research strategist. Create a focused, concrete multi-step investigation plan. Return strictly valid JSON matching the requested schema.',
    generation_config: { thinking_level: 'minimal' as const },
    response_format: {
      type: 'text' as const,
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Concise 4-9 word title summarizing the research brief.',
          },
          objective: {
            type: 'string',
            description: 'Clear 1-2 sentence statement of what the report will establish.',
          },
          angles: {
            type: 'array',
            items: { type: 'string' },
            description: `Exactly ${angleCount} concrete sub-questions to investigate using web search and synthesis.`,
          },
          outline: {
            type: 'array',
            items: { type: 'string' },
            description: '4 to 6 clean report section headings in reading order.',
          },
        },
        required: ['title', 'objective', 'angles', 'outline'],
      },
    },
    input: `RESEARCH BRIEF:\n${params.prompt}${revisionContext}`,
  };

  let interaction;
  try {
    interaction = await ai.interactions.create({
      model: PLAN_MODEL,
      ...requestPayload,
    });
  } catch (firstErr) {
    console.warn(`Plan call failed on ${PLAN_MODEL}, retrying on ${RESEARCH_MODEL}:`, firstErr);
    interaction = await ai.interactions.create({
      model: RESEARCH_MODEL,
      ...requestPayload,
    });
  }

  const rawText = interaction.output_text || extractAllModelText(interaction.steps);
  const parsed = extractJsonObject(rawText);
  if (!parsed) {
    throw new Error('Could not parse a structured research plan from the model response.');
  }

  const title = truncate(
    typeof parsed.title === 'string' && parsed.title.trim()
      ? parsed.title.trim()
      : buildSessionTitle(params.prompt),
    SCHEMA_LIMITS.maxTitle,
  );
  const plan = clampPlan({
    objective: typeof parsed.objective === 'string' ? parsed.objective : '',
    angles: Array.isArray(parsed.angles) ? (parsed.angles as string[]) : [],
    outline: Array.isArray(parsed.outline) ? (parsed.outline as string[]) : [],
  });

  if (plan.angles.length === 0) {
    plan.angles = [truncate(params.prompt, SCHEMA_LIMITS.maxAngleLen)];
  }
  return { title, plan };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, model: RESEARCH_MODEL, planModel: PLAN_MODEL, projectId: projectId || null });
});

app.post('/api/research/plan', requireAuth, async (req: AuthedRequest, res: Response) => {
  try {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt || prompt.length > SCHEMA_LIMITS.maxPrompt) {
      res.status(400).json({ error: 'Please provide a research question (1–4,000 characters).' });
      return;
    }
    const mode: ResearchMode = req.body?.mode === 'deep' ? 'deep' : 'standard';
    const feedback =
      typeof req.body?.feedback === 'string' ? truncate(req.body.feedback.trim(), 2000) : undefined;
    const previousPlan = req.body?.previousPlan ? clampPlan(req.body.previousPlan) : undefined;

    const result = await generatePlan({ prompt, mode, previousPlan, feedback });
    res.json(result);
  } catch (err) {
    console.error('Plan error:', err);
    res.status(500).json({ error: formatErrorForUser(err) });
  }
});

app.post('/api/research/execute', requireAuth, async (req: AuthedRequest, res: Response) => {
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt || prompt.length > SCHEMA_LIMITS.maxPrompt) {
    res.status(400).json({ error: 'Please provide a research question (1–4,000 characters).' });
    return;
  }

  const mode: ResearchMode = req.body?.mode === 'deep' ? 'deep' : 'standard';
  const toolNames = sanitizeTools(req.body?.tools);
  const incomingPlan = req.body?.plan ? clampPlan(req.body.plan) : undefined;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  let aborted = false;
  const keepAlive = setInterval(() => {
    if (!aborted) {
      res.write(': keepalive\n\n');
    }
  }, 12000);
  req.on('close', () => {
    aborted = true;
    clearInterval(keepAlive);
  });

  let stepCount = 0;
  const emitTrace = (
    type: 'status' | 'thought' | 'search' | 'url' | 'angle' | 'error',
    label: string,
    detail?: string,
  ) => {
    if (aborted) return;
    stepCount++;
    sendSse(res, 'trace', {
      id: `${Date.now()}-${stepCount}`,
      type,
      label,
      detail: detail ? truncate(detail, 500) : undefined,
      timestamp: Date.now(),
    });
  };

  try {
    let plan: ResearchPlan;
    if (incomingPlan && incomingPlan.angles.length > 0) {
      plan = incomingPlan;
    } else {
      emitTrace('status', 'Drafting investigation plan', `Preparing ${mode} research angles`);
      const generated = await generatePlan({ prompt, mode });
      plan = generated.plan;
      if (!aborted) {
        sendSse(res, 'plan', { plan });
      }
    }

    const maxAngles = mode === 'deep' ? 4 : 3;
    const anglesToRun = plan.angles.slice(0, maxAngles);
    const interactionTools = toolNames.map((name) => ({ type: name }));
    const collectedFindings: { angle: string; text: string }[] = [];
    let collectedSources: ResearchSource[] = [];

    emitTrace(
      'status',
      `Investigating ${anglesToRun.length} research angles`,
      `Tools: ${toolNames.map((t) => t.replace('_', ' ')).join(', ')}`,
    );

    for (let idx = 0; idx < anglesToRun.length; idx++) {
      if (aborted) return;
      const angle = anglesToRun[idx];
      emitTrace('angle', `Angle ${idx + 1} of ${anglesToRun.length}`, angle);

      const stream = await ai.interactions.create({
        model: RESEARCH_MODEL,
        store: false,
        tools: interactionTools,
        stream: true,
        system_instruction:
          'You are an investigative research analyst. Use the provided tools to gather factual, up-to-date evidence with concrete numbers, dates, and URLs. Cite sources inline as [Title](https://...). Keep notes dense, accurate, and free of fluff.',
        generation_config: {
          thinking_level: mode === 'deep' ? 'medium' : 'low',
        },
        input: `MAIN BRIEF: ${prompt}\n\nCURRENT RESEARCH ANGLE (${idx + 1}/${anglesToRun.length}): ${angle}\n\nInvestigate thoroughly and return grounded findings with inline markdown links to authoritative sources you consulted.`,
      });

      let angleText = '';
      let thoughtBuffer = '';
      let finalSteps: unknown[] = [];

      for await (const event of stream) {
        if (aborted) return;
        const ev = event as {
          event_type?: string;
          delta?: { type?: string; text?: string; query?: string; queries?: string[]; url?: string };
          step?: { type?: string; arguments?: Record<string, unknown>; summary?: Array<{ type?: string; text?: string }> };
          interaction?: { steps?: unknown[] };
        };

        if (ev.event_type === 'step.delta' && ev.delta) {
          if (ev.delta.type === 'text' && ev.delta.text) {
            angleText += ev.delta.text;
          } else if (ev.delta.type === 'thought' && ev.delta.text) {
            thoughtBuffer += ev.delta.text;
            if (thoughtBuffer.length > 260) {
              emitTrace('thought', 'Reasoning', thoughtBuffer.trim());
              thoughtBuffer = '';
            }
          }
        } else if (ev.event_type === 'step.start' && ev.step) {
          if (ev.step.type === 'google_search_call') {
            const qArg = ev.step.arguments?.query || ev.step.arguments?.queries;
            const detail = Array.isArray(qArg)
              ? qArg.join(' · ')
              : typeof qArg === 'string'
                ? qArg
                : angle;
            emitTrace('search', 'Searched web', detail);
          } else if (ev.step.type === 'url_context_call') {
            const uArg = ev.step.arguments?.url || ev.step.arguments?.urls;
            const detail = Array.isArray(uArg)
              ? uArg.join(', ')
              : typeof uArg === 'string'
                ? uArg
                : 'Inspecting source page';
            emitTrace('url', 'Reading page', detail);
          }
        } else if (ev.event_type === 'step.stop' && ev.step?.type === 'thought') {
          const summaryText = Array.isArray(ev.step.summary)
            ? ev.step.summary
                .filter((c) => c.type === 'text' && typeof c.text === 'string')
                .map((c) => c.text)
                .join(' ')
            : thoughtBuffer;
          if (summaryText.trim()) {
            emitTrace('thought', 'Reasoning', summaryText.trim());
          }
          thoughtBuffer = '';
        } else if (ev.event_type === 'interaction.completed' && ev.interaction?.steps) {
          finalSteps = ev.interaction.steps;
          if (!angleText) {
            angleText = extractAllModelText(ev.interaction.steps);
          }
        }
      }

      if (thoughtBuffer.trim()) {
        emitTrace('thought', 'Reasoning', thoughtBuffer.trim());
      }

      const stepSources = extractSourcesFromSteps(finalSteps);
      const linkSources = extractMarkdownLinks(angleText);
      const merged = dedupeSources([...collectedSources, ...stepSources, ...linkSources]);
      if (merged.length > collectedSources.length) {
        collectedSources = merged;
        sendSse(res, 'sources', { sources: collectedSources });
        emitTrace('url', `Verified ${collectedSources.length} unique sources`, collectedSources[collectedSources.length - 1]?.domain);
      }

      collectedFindings.push({ angle, text: truncate(angleText.trim(), 16000) });
    }

    if (aborted) return;
    emitTrace('status', 'Synthesizing final cited report', 'Combining findings and checking links');

    const outlineInstruction =
      plan.outline.length > 0
        ? `Structure the report using these headings:\n${plan.outline.map((h) => `## ${h}`).join('\n')}`
        : 'Structure the report with an Executive Summary, detailed analysis sections, a Markdown comparison table where appropriate, and Key Takeaways / Open Questions.';

    const sourceListText =
      collectedSources.length > 0
        ? collectedSources.map((s, i) => `${i + 1}. [${s.title}](${s.url})`).join('\n')
        : 'Cite only real URLs present in the research notes.';

    const synthesisInput = [
      `ORIGINAL RESEARCH BRIEF:\n${prompt}`,
      `OBJECTIVE:\n${plan.objective || prompt}`,
      outlineInstruction,
      `VERIFIED SOURCES AVAILABLE:\n${sourceListText}`,
      `GROUNDED RESEARCH NOTES:\n${collectedFindings
        .map((f, i) => `### Angle ${i + 1}: ${f.angle}\n${f.text}`)
        .join('\n\n')}`,
    ].join('\n\n');

    const synthStream = await ai.interactions.create({
      model: RESEARCH_MODEL,
      store: false,
      stream: true,
      system_instruction:
        'You are a senior research editor writing a crisp, authoritative Markdown report. Never invent statistics, quotes, or URLs—only cite links that appear in the provided notes or verified sources list. Use clean headings (##), bullet lists, bold key terms, and Markdown tables when comparing options. Use clickable inline citations like [Source](https://...). End with concise open questions or next steps.',
      generation_config: {
        thinking_level: mode === 'deep' ? 'medium' : 'low',
      },
      input: synthesisInput,
    });

    let fullMarkdown = '';
    for await (const event of synthStream) {
      if (aborted) return;
      const ev = event as {
        event_type?: string;
        delta?: { type?: string; text?: string };
        interaction?: { steps?: unknown[] };
      };
      if (ev.event_type === 'step.delta' && ev.delta?.type === 'text' && ev.delta.text) {
        fullMarkdown += ev.delta.text;
        sendSse(res, 'report_delta', { text: ev.delta.text });
      } else if (ev.event_type === 'interaction.completed' && !fullMarkdown && ev.interaction?.steps) {
        fullMarkdown = extractAllModelText(ev.interaction.steps);
        if (fullMarkdown) {
          sendSse(res, 'report_delta', { text: fullMarkdown });
        }
      }
    }

    const finalSources = dedupeSources([...collectedSources, ...extractMarkdownLinks(fullMarkdown)]);
    const summary = extractSummaryFromMarkdown(fullMarkdown);

    sendSse(res, 'complete', {
      markdown: truncate(fullMarkdown.trim(), SCHEMA_LIMITS.maxMarkdown),
      summary,
      sources: finalSources,
      stepCount,
    });
    clearInterval(keepAlive);
    res.end();
  } catch (err) {
    console.error('Research execution error:', err);
    clearInterval(keepAlive);
    if (!aborted) {
      sendSse(res, 'error', { error: formatErrorForUser(err) });
      res.end();
    }
  }
});

app.post('/api/research/followup', requireAuth, async (req: AuthedRequest, res: Response) => {
  try {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const reportMarkdown =
      typeof req.body?.reportMarkdown === 'string' ? req.body.reportMarkdown.trim() : '';
    const useWebSearch = Boolean(req.body?.useWebSearch);
    const history = Array.isArray(req.body?.history)
      ? (req.body.history as Array<{ role?: string; content?: string }>).slice(-8)
      : [];

    if (!question || question.length > 2000) {
      res.status(400).json({ error: 'Please enter a follow-up question (1–2,000 characters).' });
      return;
    }

    const transcript = history
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${truncate(m.content || '', 2500)}`)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model: RESEARCH_MODEL,
      store: false,
      ...(useWebSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
      system_instruction:
        'You are answering follow-up questions about a completed Proofdesk research report. Be direct, thorough, and cite URLs inline as [Title](https://...) whenever referencing sources or web results. Do not invent citations.',
      generation_config: { thinking_level: 'low' },
      input: [
        `COMPLETED REPORT CONTEXT:\n${truncate(reportMarkdown, 40000)}`,
        transcript ? `PRIOR FOLLOW-UP CONVERSATION:\n${transcript}` : '',
        `NEW QUESTION:\n${question}`,
      ]
        .filter(Boolean)
        .join('\n\n'),
    });

    const answer = interaction.output_text || extractAllModelText(interaction.steps);
    const sources = dedupeSources([
      ...extractSourcesFromSteps(interaction.steps),
      ...extractMarkdownLinks(answer),
    ]);

    res.json({
      answer: truncate(answer.trim(), SCHEMA_LIMITS.maxTurnContent),
      sources,
    });
  } catch (err) {
    console.error('Follow-up error:', err);
    res.status(500).json({ error: formatErrorForUser(err) });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Proofdesk server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
