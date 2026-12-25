import { useState, type FormEvent } from 'react';
import { ArrowRight, Code2, Globe, Search } from 'lucide-react';
import { SCHEMA_LIMITS, type ResearchMode, type ResearchTool } from '../types';
import { HeadlineDiscs } from './ThemeMarks';

interface BriefComposerProps {
  busy: boolean;
  onSubmit: (payload: {
    prompt: string;
    mode: ResearchMode;
    collaborativePlanning: boolean;
    tools: ResearchTool[];
  }) => void;
}

const TOOL_OPTIONS: { id: ResearchTool; label: string; icon: typeof Search }[] = [
  { id: 'google_search', label: 'Web Search', icon: Search },
  { id: 'url_context', label: 'URL Reader', icon: Globe },
  { id: 'code_execution', label: 'Code Analysis', icon: Code2 },
];

export function BriefComposer({ busy, onSubmit }: BriefComposerProps) {
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState<ResearchMode>('standard');
  const [collaborativePlanning, setCollaborativePlanning] = useState(true);
  const [tools, setTools] = useState<ResearchTool[]>(['google_search', 'url_context']);
  const [validationError, setValidationError] = useState('');

  const toggleTool = (id: ResearchTool) => {
    setTools((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((t) => t !== id);
      }
      return [...prev, id];
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) {
      setValidationError('Enter a research question to get started.');
      return;
    }
    if (trimmed.length > SCHEMA_LIMITS.maxPrompt) {
      setValidationError(`Keep your question under ${SCHEMA_LIMITS.maxPrompt.toLocaleString()} characters.`);
      return;
    }
    setValidationError('');
    onSubmit({ prompt: trimmed, mode, collaborativePlanning, tools });
  };

  return (
    <section className="max-w-3xl mx-auto w-full py-6 md:py-10 space-y-8">
      <div className="anim-fade-up [--d:0ms] space-y-2.5">
        <h1 className="font-display text-3xl md:text-[40px] font-medium tracking-[-0.03em] leading-[1.1] text-[#111111]">
          What should we investigate
          <HeadlineDiscs />
        </h1>
        <p className="text-[15px] text-[#5C574E]">
          Ask a complex question, include specific URLs to inspect, or specify comparison criteria.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="anim-fade-up [--d:80ms] theme-card p-6 md:p-7 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="research-prompt" className="text-sm font-semibold text-[#111111]">
              Research Brief
            </label>
            <span className="font-mono text-xs text-[#5C574E] tabular-nums">
              {prompt.length} / {SCHEMA_LIMITS.maxPrompt}
            </span>
          </div>
          <textarea
            id="research-prompt"
            rows={5}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (validationError) setValidationError('');
            }}
            maxLength={SCHEMA_LIMITS.maxPrompt}
            placeholder="Enter your research question, comparison criteria, or URLs to inspect..."
            className="theme-input w-full p-4 text-[15px] leading-relaxed resize-y bg-[#F3EFE8]/60 focus:bg-white"
          />
          {validationError && (
            <p role="alert" className="anim-pop text-xs font-medium text-[#C2410C]">
              {validationError}
            </p>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-5 pt-4 border-t border-[#CFC7B8]">
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#5C574E]">Research Depth</span>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Research depth">
              <button
                type="button"
                onClick={() => setMode('standard')}
                className={`theme-btn py-2 px-3 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  mode === 'standard' ? 'bg-[#111111] text-[#F4F899]' : 'bg-white text-[#111111] hover:bg-[#F3EFE8]'
                }`}
              >
                Standard (3 angles)
              </button>
              <button
                type="button"
                onClick={() => setMode('deep')}
                className={`theme-btn py-2 px-3 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  mode === 'deep' ? 'bg-[#111111] text-[#F4F899]' : 'bg-white text-[#111111] hover:bg-[#F3EFE8]'
                }`}
              >
                Deep (4 angles)
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#5C574E]">Workflow</span>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Workflow mode">
              <button
                type="button"
                onClick={() => setCollaborativePlanning(true)}
                className={`theme-btn py-2 px-3 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  collaborativePlanning
                    ? 'bg-[#E7E1D6] text-[#111111]'
                    : 'bg-white text-[#5C574E] hover:bg-[#F3EFE8]'
                }`}
              >
                Plan First
              </button>
              <button
                type="button"
                onClick={() => setCollaborativePlanning(false)}
                className={`theme-btn py-2 px-3 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  !collaborativePlanning
                    ? 'bg-[#E7E1D6] text-[#111111]'
                    : 'bg-white text-[#5C574E] hover:bg-[#F3EFE8]'
                }`}
              >
                Run Immediately
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[#CFC7B8]">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Grounding tools">
            {TOOL_OPTIONS.map((tool) => {
              const Icon = tool.icon;
              const active = tools.includes(tool.id);
              return (
                <button
                  key={tool.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleTool(tool.id)}
                  className={`theme-btn px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    active ? 'bg-[#F4F899] text-[#111111]' : 'bg-white text-[#5C574E] hover:text-[#111111]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tool.label}
                </button>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="group theme-btn bg-[#111111] hover:bg-[#2A2A27] text-white font-medium text-sm px-6 py-3 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>
              {busy ? 'Starting...' : collaborativePlanning ? 'Draft Plan' : 'Start Research'}
            </span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </div>
      </form>
    </section>
  );
}
