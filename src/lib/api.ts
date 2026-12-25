import { auth } from './firebase';
import type {
  ResearchMode,
  ResearchPlan,
  ResearchSource,
  ResearchTool,
  TraceEvent,
} from '../types';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google to run research.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function requestResearchPlan(params: {
  prompt: string;
  mode: ResearchMode;
  previousPlan?: ResearchPlan;
  feedback?: string;
}): Promise<{ title: string; plan: ResearchPlan }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/research/plan', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (!data.error && (res.status === 502 || res.status === 503 || res.status === 504)) {
      throw new Error('The planning request timed out. Please try again.');
    }
    throw new Error(data.error || `Plan request failed (${res.status}).`);
  }
  return {
    title: data.title,
    plan: data.plan,
  };
}

export interface ExecuteStreamCallbacks {
  onTrace: (event: TraceEvent) => void;
  onReportDelta: (text: string) => void;
  onSources: (sources: ResearchSource[]) => void;
  onPlan?: (plan: ResearchPlan) => void;
  onComplete: (result: {
    markdown: string;
    summary: string;
    sources: ResearchSource[];
    stepCount: number;
  }) => void;
  onError: (message: string) => void;
}

export async function streamResearchExecution(
  params: {
    prompt: string;
    mode: ResearchMode;
    tools: ResearchTool[];
    plan: ResearchPlan;
  },
  callbacks: ExecuteStreamCallbacks,
  signal?: AbortSignal,
): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/research/execute', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
    signal,
  });

  if (!res.ok || !res.body) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Research run failed (${res.status}).`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finished = false;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';

    for (const chunk of chunks) {
      const lines = chunk.split('\n');
      let eventName = 'message';
      let dataStr = '';
      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataStr += line.slice(5).trim();
        }
      }
      if (!dataStr) continue;
      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(dataStr) as Record<string, unknown>;
      } catch {
        continue;
      }

      if (eventName === 'trace') {
        callbacks.onTrace({
          id: String(payload.id || `${Date.now()}-${Math.random()}`),
          type: (payload.type as TraceEvent['type']) || 'status',
          label: String(payload.label || 'Working'),
          detail: typeof payload.detail === 'string' ? payload.detail : undefined,
          timestamp: typeof payload.timestamp === 'number' ? payload.timestamp : Date.now(),
        });
      } else if (eventName === 'plan' && callbacks.onPlan) {
        callbacks.onPlan(payload.plan as ResearchPlan);
      } else if (eventName === 'report_delta' && typeof payload.text === 'string') {
        callbacks.onReportDelta(payload.text);
      } else if (eventName === 'sources' && Array.isArray(payload.sources)) {
        callbacks.onSources(payload.sources as ResearchSource[]);
      } else if (eventName === 'complete') {
        finished = true;
        callbacks.onComplete({
          markdown: String(payload.markdown || ''),
          summary: String(payload.summary || ''),
          sources: Array.isArray(payload.sources) ? (payload.sources as ResearchSource[]) : [],
          stepCount: typeof payload.stepCount === 'number' ? payload.stepCount : 1,
        });
      } else if (eventName === 'error') {
        finished = true;
        callbacks.onError(String(payload.error || 'Research run failed.'));
      }
    }
  }

  if (!finished && !signal?.aborted) {
    callbacks.onError('The research stream ended unexpectedly. Please retry.');
  }
}

export async function requestFollowUp(params: {
  question: string;
  reportMarkdown: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  useWebSearch: boolean;
}): Promise<{ answer: string; sources: ResearchSource[] }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/research/followup', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Follow-up request failed (${res.status}).`);
  }
  return {
    answer: String(data.answer || ''),
    sources: Array.isArray(data.sources) ? (data.sources as ResearchSource[]) : [],
  };
}
