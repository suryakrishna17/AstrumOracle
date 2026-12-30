import type { ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|<br\s*\/?>)/gi);
  return parts.map((part, idx) => {
    if (/^<br\s*\/?>$/i.test(part)) {
      return <br key={idx} />;
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={idx} className="italic text-[#C4B5FD]">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded border border-cyan-400/20 bg-cyan-400/10 px-1.5 py-0.5 font-data text-xs text-[#67E8F9]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed);
}

export function MarkdownRenderer({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const nodes: ReactNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      nodes.push(<div key={`sp-${i}`} className="h-1" />);
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      nodes.push(<hr key={`hr-${i}`} className="my-2 border-white/15" />);
      continue;
    }

    // Markdown table block
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = parseTableRow(trimmed);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      i -= 1;

      nodes.push(
        <div
          key={`tbl-${i}`}
          className="my-2 overflow-x-auto rounded-lg border border-white/15 bg-black/70"
        >
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/15 bg-white/5 text-[11px] font-semibold text-[#67E8F9]">
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-3 py-2">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-[#CBD2E0]">
                      {renderInline(row[cIdx] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (trimmed.startsWith('# ')) {
      nodes.push(
        <h2
          key={`h1-${i}`}
          className="font-display pt-2 text-lg font-bold tracking-wider text-white uppercase"
        >
          {renderInline(trimmed.slice(2))}
        </h2>,
      );
      continue;
    }
    if (trimmed.startsWith('## ')) {
      nodes.push(
        <h3
          key={`h2-${i}`}
          className="font-display pt-2 text-base font-semibold tracking-wider text-white uppercase"
        >
          {renderInline(trimmed.slice(3))}
        </h3>,
      );
      continue;
    }
    if (trimmed.startsWith('### ')) {
      nodes.push(
        <h3
          key={`h3-${i}`}
          className="font-display pt-2 text-base font-semibold tracking-wider text-[#67E8F9] uppercase"
        >
          {renderInline(trimmed.slice(4))}
        </h3>,
      );
      continue;
    }
    if (trimmed.startsWith('#### ')) {
      nodes.push(
        <h4
          key={`h4-${i}`}
          className="pt-1.5 text-sm font-semibold tracking-wide text-[#C084FC]"
        >
          {renderInline(trimmed.slice(5))}
        </h4>,
      );
      continue;
    }
    if (trimmed.startsWith('> ')) {
      nodes.push(
        <blockquote
          key={`bq-${i}`}
          className="rounded-r-lg border-l-2 border-[#22D3EE]/70 bg-cyan-500/5 px-3.5 py-2 text-xs text-[#D5DCE8]"
        >
          {renderInline(trimmed.slice(2))}
        </blockquote>,
      );
      continue;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      nodes.push(
        <div key={`ul-${i}`} className="flex gap-2.5 pl-1">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#22D3EE]" />
          <p>{renderInline(trimmed.slice(2))}</p>
        </div>,
      );
      continue;
    }
    if (/^\d+\.\s/.test(trimmed)) {
      const match = trimmed.match(/^(\d+\.)\s(.*)$/);
      if (match) {
        nodes.push(
          <div key={`ol-${i}`} className="flex gap-2.5 pl-1">
            <span className="font-data text-xs font-medium text-[#C084FC]">
              {match[1]}
            </span>
            <p>{renderInline(match[2])}</p>
          </div>,
        );
        continue;
      }
    }

    nodes.push(<p key={`p-${i}`}>{renderInline(trimmed)}</p>);
  }

  return (
    <div className="space-y-2 text-sm leading-relaxed text-[#CBD2E0]">
      {nodes}
    </div>
  );
}
