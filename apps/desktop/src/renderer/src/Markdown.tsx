import type { ReactNode } from 'react';

/**
 * A tiny, safe Markdown renderer for lesson snippets: **bold**, "- " bullets, "> " quotes,
 * numbered lines and simple tables. It builds React elements (never raw HTML), so pack text
 * cannot inject anything into the overlay.
 */
export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = (lines[i] ?? '').trim();
    if (!line) continue;
    if (line.startsWith('|')) {
      // Table: show each row as cells separated by " · ", skip the |---| line.
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('|')) {
        const cells = (lines[i] ?? '')
          .trim()
          .slice(1, -1)
          .split('|')
          .map((c) => c.trim());
        if (!cells.every((c) => /^:?-+:?$/.test(c))) rows.push(cells);
        i++;
      }
      i--;
      blocks.push(
        <div className="md-table" key={blocks.length}>
          {rows.map((cells, r) => (
            <div className={r === 0 ? 'md-row md-head' : 'md-row'} key={cells.join('|')}>
              {inline(cells.join(' · '))}
            </div>
          ))}
        </div>,
      );
    } else if (/^[-*] /.test(line)) {
      blocks.push(
        <div className="md-bullet" key={blocks.length}>
          • {inline(line.slice(2))}
        </div>,
      );
    } else if (line.startsWith('> ')) {
      blocks.push(
        <div className="md-quote" key={blocks.length}>
          {inline(line.slice(2))}
        </div>,
      );
    } else {
      blocks.push(<p key={blocks.length}>{inline(line)}</p>);
    }
  }
  return <div className="md">{blocks}</div>;
}

/** **bold** → <strong>; everything else stays text. */
function inline(text: string): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        // biome-ignore lint/suspicious/noArrayIndexKey: parts of one static string
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : (
        part
      ),
    );
}
