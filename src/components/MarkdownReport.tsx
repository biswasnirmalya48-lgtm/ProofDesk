import { Fragment, useMemo } from 'react';
import { ExternalLink } from 'lucide-react';
import { parseMarkdownBlocks, tokenizeInline } from '../utils/research';

function renderInline(text: string) {
  const tokens = tokenizeInline(text);
  return tokens.map((token, idx) => {
    switch (token.type) {
      case 'bold':
        return (
          <strong key={idx} className="font-semibold text-[#111111]">
            {token.value}
          </strong>
        );
      case 'italic':
        return (
          <em key={idx} className="italic">
            {token.value}
          </em>
        );
      case 'code':
        return (
          <code
            key={idx}
            className="font-mono text-[0.87em] bg-[#F3EFE8] px-1.5 py-0.5 rounded-[6px] border border-[#CFC7B8]"
          >
            {token.value}
          </code>
        );
      case 'link':
        return (
          <a
            key={idx}
            href={token.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#C2410C] font-medium underline decoration-[1.5px] underline-offset-2 hover:bg-[#F4F899] hover:text-[#111111] transition-colors rounded-[3px]"
          >
            {token.label}
            <ExternalLink className="w-3 h-3 inline-block ml-0.5 -mt-0.5 align-middle" aria-hidden="true" />
          </a>
        );
      default:
        return <Fragment key={idx}>{token.value}</Fragment>;
    }
  });
}

interface MarkdownReportProps {
  markdown: string;
  compact?: boolean;
}

export function MarkdownReport({ markdown, compact = false }: MarkdownReportProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(markdown), [markdown]);

  if (blocks.length === 0) {
    return null;
  }

  return (
    <article
      className={`max-w-[72ch] text-[#111111] ${
        compact ? 'space-y-4 text-[14.5px]' : 'space-y-5 text-[15.5px]'
      } leading-[1.68]`}
    >
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'heading': {
            if (block.level === 1) {
              return (
                <h1
                  key={index}
                  className="font-display text-3xl font-medium tracking-tight pt-2 pb-1.5 border-b-[1.5px] border-[#111111]"
                >
                  {block.text}
                </h1>
              );
            }
            if (block.level === 2) {
              return (
                <h2
                  key={index}
                  className={`font-display ${
                    compact ? 'text-[20px] pt-3' : 'text-2xl pt-5'
                  } font-medium tracking-tight pb-1.5 border-b border-[#CFC7B8]`}
                >
                  {block.text}
                </h2>
              );
            }
            if (block.level === 3) {
              return (
                <h3 key={index} className="font-display text-lg font-medium pt-3 tracking-tight">
                  {block.text}
                </h3>
              );
            }
            return (
              <h4 key={index} className="font-display text-base font-medium pt-2">
                {block.text}
              </h4>
            );
          }

          case 'paragraph':
            return (
              <p key={index} className="text-[#2C2A26]">
                {renderInline(block.text)}
              </p>
            );

          case 'blockquote':
            return (
              <blockquote
                key={index}
                className="bg-[#E7E1D6]/70 border-[1.5px] border-[#111111] rounded-[16px] px-5 py-3.5 text-[#111111]"
              >
                {renderInline(block.text)}
              </blockquote>
            );

          case 'list':
            if (block.ordered) {
              return (
                <ol key={index} className="list-decimal pl-6 space-y-2 text-[#2C2A26]">
                  {block.items.map((item, idx) => (
                    <li key={idx} className="pl-1">
                      {renderInline(item)}
                    </li>
                  ))}
                </ol>
              );
            }
            return (
              <ul key={index} className="list-disc pl-6 space-y-2 text-[#2C2A26]">
                {block.items.map((item, idx) => (
                  <li key={idx} className="pl-1">
                    {renderInline(item)}
                  </li>
                ))}
              </ul>
            );

          case 'code':
            return (
              <pre
                key={index}
                className="bg-[#111111] text-[#F7F5F0] p-4 rounded-[16px] overflow-x-auto text-[13px] leading-relaxed font-mono border-[1.5px] border-[#111111]"
              >
                <code>{block.content}</code>
              </pre>
            );

          case 'table':
            return (
              <div key={index} className="overflow-x-auto my-2 border-[1.5px] border-[#111111] rounded-[16px]">
                <table className="w-full text-left border-collapse text-[13.5px]">
                  <thead className="bg-[#E7E1D6] border-b-[1.5px] border-[#111111]">
                    <tr>
                      {block.headers.map((header, hIdx) => (
                        <th
                          key={hIdx}
                          className="px-4 py-2.5 font-semibold text-[#111111] border-r last:border-r-0 border-[#CFC7B8] whitespace-nowrap"
                        >
                          {renderInline(header)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-[#E7E1D6]">
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-[#F3EFE8]/60">
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-4 py-2.5 border-r last:border-r-0 border-[#E7E1D6] align-top tabular-nums"
                          >
                            {renderInline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case 'hr':
            return <hr key={index} className="border-t border-[#CFC7B8] my-6" />;

          default:
            return null;
        }
      })}
    </article>
  );
}
