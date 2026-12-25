export type ResearchMode = 'standard' | 'deep';
export type ResearchStatus = 'planning' | 'running' | 'completed' | 'failed';
export type ResearchTool = 'google_search' | 'url_context' | 'code_execution';
export type TurnRole = 'user' | 'assistant';
export type TurnKind = 'plan' | 'refinement' | 'trace' | 'followup';

export interface ResearchPlan {
  objective: string;
  angles: string[];
  outline: string[];
}

export interface ResearchSource {
  title: string;
  url: string;
  domain: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  defaultMode: ResearchMode;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResearchSession {
  id: string;
  ownerId: string;
  title: string;
  prompt: string;
  status: ResearchStatus;
  mode: ResearchMode;
  collaborativePlanning: boolean;
  tools: ResearchTool[];
  pinned: boolean;
  plan: ResearchPlan;
  stepCount: number;
  sourceCount: number;
  errorMessage: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ResearchReport {
  ownerId: string;
  sessionId: string;
  markdown: string;
  summary: string;
  sources: ResearchSource[];
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface SessionTurn {
  id: string;
  ownerId: string;
  sessionId: string;
  role: TurnRole;
  kind: TurnKind;
  content: string;
  createdAtMs: number;
}

export interface TraceEvent {
  id: string;
  type: 'status' | 'thought' | 'search' | 'url' | 'angle' | 'error';
  label: string;
  detail?: string;
  timestamp: number;
}

export const SCHEMA_LIMITS = {
  maxId: 128,
  maxTitle: 160,
  maxPrompt: 4000,
  maxError: 1000,
  maxObjective: 1000,
  maxAngles: 8,
  maxAngleLen: 500,
  maxOutline: 12,
  maxOutlineLen: 300,
  maxTools: 3,
  maxMarkdown: 180000,
  maxSummary: 1200,
  maxSources: 60,
  maxSourceTitle: 240,
  maxSourceUrl: 2000,
  maxSourceDomain: 200,
  maxTurnContent: 24000,
} as const;

export const ALLOWED_TOOLS: readonly ResearchTool[] = [
  'google_search',
  'url_context',
  'code_execution',
] as const;

export const EMPTY_PLAN: ResearchPlan = {
  objective: '',
  angles: [],
  outline: [],
};
