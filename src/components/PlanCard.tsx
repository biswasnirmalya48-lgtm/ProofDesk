import { useState, type FormEvent } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import type { ResearchPlan } from '../types';
import { SparkDiamond } from './ThemeMarks';

interface PlanCardProps {
  plan: ResearchPlan;
  busy: boolean;
  onRefine: (feedback: string) => void;
  onApprove: () => void;
}

export function PlanCard({ plan, busy, onRefine, onApprove }: PlanCardProps) {
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const handleRefine = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = feedback.trim();
    if (!trimmed) {
      setError('Describe what you want to add, remove, or emphasize.');
      return;
    }
    setError('');
    onRefine(trimmed);
    setFeedback('');
  };

  return (
    <section className="anim-tab-enter theme-card p-6 md:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#CFC7B8]">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C574E]">
            <SparkDiamond className="w-3.5 h-3.5" />
            <span>Collaborative plan · Awaiting approval</span>
          </p>
          <h2 className="font-display text-2xl font-medium tracking-tight mt-1.5">
            Review investigation plan
          </h2>
        </div>

        <button
          type="button"
          onClick={onApprove}
          disabled={busy}
          className="group theme-btn bg-[#F4F899] hover:bg-[#EDF374] text-[#111111] text-sm font-semibold px-5 py-2.5 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{busy ? 'Working...' : 'Approve & Run'}</span>
          <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
        </button>
      </div>

      <div className="space-y-5">
        <div>
          <h3 className="text-xs font-medium text-[#5C574E] mb-1.5">Objective</h3>
          <p className="text-[15.5px] leading-relaxed text-[#111111]">{plan.objective}</p>
        </div>

        <div>
          <h3 className="text-xs font-medium text-[#5C574E] mb-3">Research Angles</h3>
          <ol className="space-y-2.5">
            {plan.angles.map((angle, idx) => (
              <li
                key={idx}
                style={{ animationDelay: `${idx * 55}ms` }}
                className="anim-trace-in flex gap-3 text-[14.5px] leading-relaxed bg-[#F3EFE8] rounded-[16px] px-4 py-3 border border-[#CFC7B8]"
              >
                <span className="font-mono font-medium text-[#C2410C] tabular-nums shrink-0">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <span>{angle}</span>
              </li>
            ))}
          </ol>
        </div>

        {plan.outline.length > 0 && (
          <div>
            <h3 className="text-xs font-medium text-[#5C574E] mb-2">Report Outline</h3>
            <p className="text-sm font-medium text-[#2C2A26]">{plan.outline.join('  ·  ')}</p>
          </div>
        )}
      </div>

      <form onSubmit={handleRefine} className="pt-5 border-t border-[#CFC7B8] space-y-3">
        <label htmlFor="plan-feedback" className="block text-sm font-semibold">
          Refine this plan
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="plan-feedback"
            type="text"
            value={feedback}
            onChange={(e) => {
              setFeedback(e.target.value);
              if (error) setError('');
            }}
            maxLength={1000}
            placeholder="Describe what to add, remove, or emphasize..."
            className="theme-input flex-1 px-4 py-2.5 text-sm bg-[#F3EFE8]/60 focus:bg-white rounded-full"
          />
          <button
            type="submit"
            disabled={busy}
            className="theme-btn bg-[#E7E1D6] hover:bg-[#DCD5C7] text-[#111111] text-sm font-medium px-5 py-2.5 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            Refine Plan
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs font-medium text-[#C2410C]">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
