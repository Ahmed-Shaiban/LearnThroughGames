import { describe, expect, it } from 'vitest';
import { isTextSource, splitNotes, WORDS_PER_PAGE } from './notes.ts';

describe('splitNotes', () => {
  it('makes one page per ## section and skips the # title', () => {
    const pages = splitNotes('# My notes\n\n## Water\nIt is wet.\n\n## Ice\r\nIt is cold.\n');
    expect(pages).toEqual([
      { page: 1, text: '## Water\nIt is wet.', figures: [] },
      { page: 2, text: '## Ice\nIt is cold.', figures: [] },
    ]);
  });

  it('keeps text before the first heading as page 1', () => {
    const pages = splitNotes('Intro line.\n\n## A\nText A');
    expect(pages.map((p) => p.text)).toEqual(['Intro line.', '## A\nText A']);
  });

  it('groups paragraphs by word count when there are no headings', () => {
    const paragraph = Array.from({ length: WORDS_PER_PAGE / 2 }, () => 'word').join(' ');
    const pages = splitNotes([paragraph, paragraph, paragraph].join('\n\n'));
    expect(pages).toHaveLength(2);
    expect(pages[1]?.page).toBe(2);
  });

  it('returns nothing for empty notes', () => {
    expect(splitNotes('  \n\n')).toEqual([]);
  });
});

describe('isTextSource', () => {
  it('accepts Markdown and text, not PDF', () => {
    expect(isTextSource('notes.md')).toBe(true);
    expect(isTextSource('NOTES.TXT')).toBe(true);
    expect(isTextSource('book.pdf')).toBe(false);
  });
});
