import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSessionTitle,
  clampPlan,
  dedupeSources,
  extractJsonObject,
  extractMarkdownLinks,
  extractSourcesFromSteps,
  filterSessions,
  parseMarkdownBlocks,
  sanitizeHttpUrl,
  sanitizeTools,
  tokenizeInline,
} from './research';
import type { ResearchSession } from '../types';

test('sanitizeHttpUrl allows only http and https URLs', () => {
  assert.equal(sanitizeHttpUrl('https://example.com/path'), 'https://example.com/path');
  assert.equal(sanitizeHttpUrl('http://example.org'), 'http://example.org/');
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeHttpUrl('not a url'), null);
});

test('dedupeSources removes duplicates, strips trailing slash and hash, and rejects unsafe schemes', () => {
  const out = dedupeSources([
    { title: 'IEA Report', url: 'https://www.iea.org/report/' },
    { title: 'IEA Report Dup', url: 'https://www.iea.org/report#section-1' },
    { title: 'Evil', url: 'javascript:void(0)' },
    { title: '', url: 'https://docs.yjs.dev/api' },
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[0].domain, 'iea.org');
  assert.equal(out[1].title, 'docs.yjs.dev');
});

test('extractMarkdownLinks pulls valid citations from markdown', () => {
  const md = 'See [NREL](https://www.nrel.gov/storage) and [Bad](javascript:alert(1)) plus [DOE](https://energy.gov/grid).';
  const links = extractMarkdownLinks(md);
  assert.equal(links.length, 2);
  assert.equal(links[0].domain, 'nrel.gov');
  assert.equal(links[1].domain, 'energy.gov');
});

test('extractSourcesFromSteps parses nested google_search_result URLs', () => {
  const steps = [
    {
      type: 'google_search_result',
      result: [
        { title: 'Example Study', url: 'https://example.com/study' },
        { title: 'Ignore', url: 'ftp://example.com/bad' },
      ],
    },
    { type: 'thought', summary: [{ type: 'text', text: 'thinking' }] },
  ];
  const sources = extractSourcesFromSteps(steps);
  assert.equal(sources.length, 1);
  assert.equal(sources[0].title, 'Example Study');
});

test('sanitizeTools keeps allowlisted tools and falls back to google_search', () => {
  assert.deepEqual(sanitizeTools(['url_context', 'shell_exec', 'url_context']), ['url_context']);
  assert.deepEqual(sanitizeTools(['invalid']), ['google_search']);
  assert.deepEqual(sanitizeTools(null), ['google_search']);
});

test('clampPlan enforces schema caps and trims whitespace', () => {
  const plan = clampPlan({
    objective: '  Investigate X  ',
    angles: ['  A1  ', '', 'A2'],
    outline: Array.from({ length: 20 }, (_, i) => `Section ${i + 1}`),
  });
  assert.equal(plan.objective, 'Investigate X');
  assert.deepEqual(plan.angles, ['A1', 'A2']);
  assert.equal(plan.outline.length, 12);
});

test('parseMarkdownBlocks handles headings, tables, lists, and code blocks', () => {
  const md = [
    '## Summary',
    '',
    'This is **bold** with [link](https://example.com).',
    '',
    '| Col A | Col B |',
    '| :--- | :--- |',
    '| 1 | 2 |',
    '',
    '- First',
    '- Second',
    '',
    '```ts',
    'const x = 1;',
    '```',
  ].join('\n');

  const blocks = parseMarkdownBlocks(md);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'table');
  assert.equal(blocks[3].type, 'list');
  assert.equal(blocks[4].type, 'code');

  const inline = tokenizeInline('Read [Docs](https://example.com) and `code`');
  assert.equal(inline.some((t) => t.type === 'link' && t.url === 'https://example.com/'), true);
  assert.equal(inline.some((t) => t.type === 'code' && t.value === 'code'), true);
});

test('filterSessions groups pinned and filters by status and search text', () => {
  const base: ResearchSession = {
    id: '1',
    ownerId: 'u1',
    title: 'Sodium-ion grid storage',
    prompt: 'compare batteries',
    status: 'completed',
    mode: 'standard',
    collaborativePlanning: true,
    tools: ['google_search'],
    pinned: true,
    plan: { objective: 'battery cost', angles: [], outline: [] },
    stepCount: 3,
    sourceCount: 2,
    errorMessage: '',
    createdAtMs: 100,
    updatedAtMs: 200,
  };
  const s2: ResearchSession = {
    ...base,
    id: '2',
    title: 'Vector databases',
    prompt: 'compare latency',
    status: 'planning',
    pinned: false,
    updatedAtMs: 300,
  };

  const all = filterSessions([base, s2], { query: '', status: 'all' });
  assert.equal(all.pinned.length, 1);
  assert.equal(all.recent.length, 1);

  const byText = filterSessions([base, s2], { query: 'vector', status: 'all' });
  assert.equal(byText.pinned.length, 0);
  assert.equal(byText.recent[0].id, '2');

  const byStatus = filterSessions([base, s2], { query: '', status: 'completed' });
  assert.equal(byStatus.pinned.length, 1);
  assert.equal(byStatus.recent.length, 0);
});

test('extractJsonObject parses fenced JSON blocks and buildSessionTitle clips long prompts', () => {
  const obj = extractJsonObject('Here is your plan:\n```json\n{"title":"Grid Study","ok":true}\n```');
  assert.equal(obj?.title, 'Grid Study');

  const title = buildSessionTitle(
    'Compare every single major commercial sodium-ion battery manufacturer across Europe and Asia with full cost modeling.',
  );
  assert.ok(title.length <= 75);
  assert.ok(title.endsWith('...'));
});
