import type { Card } from './cards.ts';

/**
 * Reads flashcards from CSV or TSV text: column 1 = question (front), column 2 = answer (back),
 * optional column 3 = deck. Quizlet's export (term TAB definition) works as is.
 * A first row like "question,answer" is skipped. Quotes follow the usual CSV rules.
 */
export function parseCardsCsv(text: string, defaultDeck: string): Card[] {
  const clean = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const firstLine = clean.split('\n', 1)[0] ?? '';
  const separator = firstLine.includes('\t')
    ? '\t'
    : firstLine.includes(';') && !firstLine.includes(',')
      ? ';'
      : ',';
  const rows = parseRows(clean, separator);
  const header = rows[0]?.map((c) => c.trim().toLowerCase()) ?? [];
  const hasHeader = ['question', 'front', 'term', 'سؤال', 'السؤال'].includes(header[0] ?? '');
  return rows
    .slice(hasHeader ? 1 : 0)
    .map((row) => row.map((cell) => cell.trim()))
    .filter((row) => row[0] && row[1])
    .map((row) => ({
      front: row[0] as string,
      back: row[1] as string,
      deck: row[2] || defaultDeck,
    }));
}

function parseRows(text: string, separator: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        cell += c;
      }
    } else if (c === '"' && cell === '') {
      quoted = true;
    } else if (c === separator) {
      row.push(cell);
      cell = '';
    } else if (c === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += c;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
