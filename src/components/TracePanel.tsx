import { AlertCircle, Check, Compass, ExternalLink, Globe, Lightbulb, Search } from 'lucide-react';
import type { ResearchSource, TraceEvent } from '../types';

interface TracePanelProps {
  trace: TraceEvent[];
  sources: ResearchSource[];
  running: boolean;
}

export function TracePanel({ trace, sources, running }: TracePanelProps) {
  return (
    <div className="space-y-6">
      <div className="theme-card-sand p-5 space-y-4 overflow-hidden">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-medium text-[#111111]">Live Activity Trace</h3>
          <span className="font-mono text-xs text-[#5C574E] tabular-nums">
            {trace.length} {trace.length === 1 ? 'step' : 'steps'}
            {running ? ' · Active' : ''}
          </span>
        </div>

        {running && (
          <div
            className="stream-shimmer h-1.5 w-full rounded-full bg-[#111111]/15"
            aria-hidden="true"
          />
        )}

        {trace.length === 0 ? (
          <p className="text-sm text-[#5C574E] py-3 border-t border-[#CFC7B8]">
            {running ? 'Starting investigation...' : 'Activity details appear here during a run.'}
          </p>
        ) : (
          <ol className="divide-y divide-[#CFC7B8] border-t border-[#CFC7B8]">
            {trace.map((item) => (
              <li key={item.id} className="anim-trace-in flex items-start gap-3 py-3 text-sm">
                <span className="w-7 h-7 mt-0.5 rounded-full border-[1.25px] border-[#111111] bg-white flex items-center justify-center shrink-0">
                  {item.type === 'search' ? (
                    <Search className="w-3.5 h-3.5 text-[#111111]" />
                  ) : item.type === 'url' ? (
                    <Globe className="w-3.5 h-3.5 text-[#C2410C]" />
                  ) : item.type === 'thought' ? (
                    <Lightbulb className="w-3.5 h-3.5 text-[#111111]" />
                  ) : item.type === 'angle' ? (
                    <Compass className="w-3.5 h-3.5 text-[#C2410C]" />
                  ) : item.type === 'error' ? (
                    <AlertCircle className="w-3.5 h-3.5 text-[#D64526]" />
                  ) : (
                    <Check className="w-3.5 h-3.5 text-[#111111]" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[#111111] text-[13.5px]">{item.label}</p>
                  {item.detail && (
                    <p className="text-[#5C574E] mt-0.5 text-[12.5px] leading-relaxed break-words">
                      {item.detail}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="theme-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-medium text-[#111111]">Verified Sources</h3>
          <span className="font-mono text-xs text-[#5C574E] tabular-nums">{sources.length}</span>
        </div>

        {sources.length === 0 ? (
          <p className="text-sm text-[#5C574E] py-3 border-t border-[#CFC7B8]">
            Sources appear here once pages are verified.
          </p>
        ) : (
          <ul className="divide-y divide-[#CFC7B8] border-t border-[#CFC7B8]">
            {sources.map((src) => (
              <li
                key={src.url}
                className="anim-trace-in py-3 text-sm transition-transform duration-150 hover:translate-x-0.5"
              >
                <a
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#C2410C] hover:underline break-words"
                >
                  {src.title}
                  <ExternalLink
                    className="w-3.5 h-3.5 inline-block ml-1 -mt-0.5 align-middle"
                    aria-hidden="true"
                  />
                </a>
                <p className="font-mono text-xs text-[#5C574E] mt-1 truncate">{src.domain}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
