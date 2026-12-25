import {
  ALLOWED_TOOLS,
  SCHEMA_LIMITS,
  type ResearchPlan,
  type ResearchSession,
  type ResearchSource,
  type ResearchStatus,
  type ResearchTool,
} from '../types';

export function truncate(value: string, maxLen: number): string {
  if (!value) return '';
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

export function sanitizeHttpUrl(rawUrl: string): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > SCHEMA_LIMITS.maxSourceUrl) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractDomain(url: string): string {
  const safe = sanitizeHttpUrl(url);
  if (!safe) return '';
  try {
    const host = new URL(safe).hostname.toLowerCase();
    return host.startsWith('www.') ? host.slice(4) : host;
  } catch {
    return '';
  }
}

export function dedupeSources(candidates: Partial<ResearchSource>[]): ResearchSource[] {
  const seen = new Set<string>();
  const result: ResearchSource[] = [];

  for (const item of candidates) {
    if (result.length >= SCHEMA_LIMITS.maxSources) break;
    const url = sanitizeHttpUrl(item.url ?? '');
    if (!url) continue;
    const key = url.replace(/#.*$/, '').replace(/\/$/, '').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const domain = truncate(extractDomain(url) || item.domain || 'source', SCHEMA_LIMITS.maxSourceDomain);
    const titleRaw = (item.title ?? '').replace(/\s+/g, ' ').trim();
    const title = truncate(titleRaw || domain, SCHEMA_LIMITS.maxSourceTitle);

    result.push({ title, url, domain });
  }

  return result;
}

export function extractMarkdownLinks(markdown: string): ResearchSource[] {
  if (!markdown) return [];
  const regex = /\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]+)\)/g;
  const found: Partial<ResearchSource>[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(markdown)) !== null) {
    found.push({ title: match[1].trim(), url: match[2].trim() });
  }
  return dedupeSources(found);
}

export function sanitizeTools(input: unknown): ResearchTool[] {
  if (!Array.isArray(input)) return ['google_search'];
  const allowedSet = new Set<string>(ALLOWED_TOOLS);
  const picked: ResearchTool[] = [];
  for (const item of input) {
    if (typeof item === 'string' && allowedSet.has(item) && !picked.includes(item as ResearchTool)) {
      picked.push(item as ResearchTool);
    }
    if (picked.length >= SCHEMA_LIMITS.maxTools) break;
  }
  return picked.length > 0 ? picked : ['google_search'];
}

export function clampPlan(raw: Partial<ResearchPlan> | null | undefined): ResearchPlan {
  const objective = truncate(
    typeof raw?.objective === 'string' ? raw.objective.trim() : '',
    SCHEMA_LIMITS.maxObjective,
  );
  const angles = Array.isArray(raw?.angles)
    ? raw.angles
        .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
        .map((a) => truncate(a.trim(), SCHEMA_LIMITS.maxAngleLen))
        .slice(0, SCHEMA_LIMITS.maxAngles)
    : [];
  const outline = Array.isArray(raw?.outline)
    ? raw.outline
        .filter((o): o is string => typeof o === 'string' && o.trim().length > 0)
        .map((o) => truncate(o.trim(), SCHEMA_LIMITS.maxOutlineLen))
        .slice(0, SCHEMA_LIMITS.maxOutline)
    : [];
  return { objective, angles, outline };
}

export function buildSessionTitle(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Untitled Research Brief';
  const sentence = cleaned.split(/[.?!]\s/)[0] || cleaned;
  const maxDisplay = 68;
  if (sentence.length <= maxDisplay) return truncate(sentence, SCHEMA_LIMITS.maxTitle);
  const clipped = sentence.slice(0, maxDisplay);
  const lastSpace = clipped.lastIndexOf(' ');
  const out = lastSpace > 24 ? clipped.slice(0, lastSpace) : clipped;
  return truncate(`${out.trim()}...`, SCHEMA_LIMITS.maxTitle);
}

export function extractSummaryFromMarkdown(markdown: string): string {
  if (!markdown) return '';
  const stripped = markdown
    .replace(/^#{1,6}\s+.*$/gm, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`>#|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return truncate(stripped, SCHEMA_LIMITS.maxSummary);
}

export function extractSourcesFromSteps(steps: unknown): ResearchSource[] {
  if (!Array.isArray(steps)) return [];
  const found: Partial<ResearchSource>[] = [];

  const visit = (node: unknown, depth: number) => {
    if (!node || depth > 5) return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item, depth + 1);
      return;
    }
    if (typeof node === 'object') {
      const rec = node as Record<string, unknown>;
      if (typeof rec.url === 'string' && rec.url.startsWith('http')) {
        found.push({
          url: rec.url,
          title: typeof rec.title === 'string' ? rec.title : typeof rec.source === 'string' ? rec.source : undefined,
        });
      }
      if (typeof rec.uri === 'string' && rec.uri.startsWith('http')) {
        found.push({
          url: rec.uri,
          title: typeof rec.title === 'string' ? rec.title : undefined,
        });
      }
      for (const key of Object.keys(rec)) {
        if (key === 'result' || key === 'sources' || key === 'citations' || key === 'annotations' || key === 'content' || key === 'urls') {
          visit(rec[key], depth + 1);
        }
      }
    }
  };

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as Record<string, unknown>;
    if (
      s.type === 'google_search_result' ||
      s.type === 'url_context_result' ||
      s.type === 'model_output'
    ) {
      visit(s, 0);
    }
  }

  return dedupeSources(found);
}

export function filterSessions(
  sessions: ResearchSession[],
  opts: { query: string; status: ResearchStatus | 'all' },
): { pinned: ResearchSession[]; recent: ResearchSession[] } {
  const q = opts.query.trim().toLowerCase();
  const filtered = sessions.filter((s) => {
    if (opts.status !== 'all' && s.status !== opts.status) return false;
    if (!q) return true;
    return (
      s.title.toLowerCase().includes(q) ||
      s.prompt.toLowerCase().includes(q) ||
      s.plan.objective.toLowerCase().includes(q)
    );
  });

  const sorted = [...filtered].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  return {
    pinned: sorted.filter((s) => s.pinned),
    recent: sorted.filter((s) => !s.pinned),
  };
}

export function formatRelativeDate(timestampMs: number, nowMs: number = Date.now()): string {
  if (!timestampMs) return 'Just now';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestampMs).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

// --- Safe Markdown AST Parser (zero raw HTML injection) ---

export type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'italic'; value: string }
  | { type: 'code'; value: string }
  | { type: 'link'; label: string; url: string };

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'blockquote'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'code'; lang: string; content: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'hr' };

export function tokenizeInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern =
    /(\[[^\]\n]+\]\((?:https?:\/\/[^\s)]+)\)|`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('[')) {
      const linkMatch = raw.match(/^\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)$/);
      const safeUrl = linkMatch ? sanitizeHttpUrl(linkMatch[2]) : null;
      if (linkMatch && safeUrl) {
        tokens.push({ type: 'link', label: linkMatch[1], url: safeUrl });
      } else {
        tokens.push({ type: 'text', value: raw });
      }
    } else if (raw.startsWith('`')) {
      tokens.push({ type: 'code', value: raw.slice(1, -1) });
    } else if (raw.startsWith('**')) {
      tokens.push({ type: 'bold', value: raw.slice(2, -2) });
    } else if (raw.startsWith('*')) {
      tokens.push({ type: 'italic', value: raw.slice(1, -1) });
    } else {
      tokens.push({ type: 'text', value: raw });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return tokens;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  if (!markdown) return [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: 'code', lang, content: buf.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Heading
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length as 1 | 2 | 3 | 4,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', text: quoteLines.join(' ') });
      continue;
    }

    // Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1].trim())
    ) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push({ type: 'list', ordered: true, items });
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return blocks;
}

export function extractJsonObject(text: string): Record<string, unknown> | null {
  if (!text) return null;
  const fenced = text.match(/```json\s*([\s\S]*?)\s*```/);
  const candidate = fenced ? fenced[1] : text.match(/\{[\s\S]*\}/)?.[0];
  if (!candidate) return null;
  try {
    const parsed = JSON.parse(candidate);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function formatErrorForUser(raw: unknown): string {
  const msg = raw instanceof Error ? raw.message : String(raw ?? 'Something went wrong.');
  if (msg.includes('429') || msg.toLowerCase().includes('quota') || msg.includes('RESOURCE_EXHAUSTED')) {
    return 'API quota limit reached for this request. Wait a moment and retry, or switch to Standard mode to use fewer searches.';
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return 'The configured API key was rejected. Check your key in Settings > Secrets.';
  }
  if (msg.includes('popup-closed-by-user')) {
    return 'Sign-in window closed before completing authentication.';
  }
  return msg.length > 260 ? `${msg.slice(0, 260)}...` : msg;
}
