import type { SourcePage } from '@game-learning/content';

/** Source files that are plain text and need no AI to read. */
export const isTextSource = (file: string) => /\.(md|markdown|txt)$/i.test(file);

/** About how many words go on one "page" when the notes have no `## ` headings. */
export const WORDS_PER_PAGE = 400;

/**
 * Splits notes into numbered "pages" so lessons can point at them like book pages.
 *
 * - With `## ` headings: one page per section (the text before the first heading, if any,
 *   is page 1). A `# ` title line at the top is not a page of its own.
 * - Without them: paragraphs are grouped into pages of about WORDS_PER_PAGE words.
 */
export function splitNotes(text: string): SourcePage[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  if (/^# /.test(lines[0] ?? '')) lines.shift();

  const sections: string[] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (/^## /.test(line) && current.join('').trim()) {
      sections.push(current.join('\n'));
      current = [];
    }
    current.push(line);
  }
  sections.push(current.join('\n'));

  const hasHeadings = lines.some((l) => /^## /.test(l));
  const chunks = hasHeadings ? sections : byWords(lines.join('\n'));
  return chunks
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > 0)
    .map((chunk, i) => ({ page: i + 1, text: chunk, figures: [] }));
}

function byWords(text: string): string[] {
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim());
  const pages: string[] = [];
  let current: string[] = [];
  let words = 0;
  for (const paragraph of paragraphs) {
    const count = paragraph.split(/\s+/).filter(Boolean).length;
    if (words > 0 && words + count > WORDS_PER_PAGE) {
      pages.push(current.join('\n\n'));
      current = [];
      words = 0;
    }
    current.push(paragraph);
    words += count;
  }
  if (current.length) pages.push(current.join('\n\n'));
  return pages;
}
