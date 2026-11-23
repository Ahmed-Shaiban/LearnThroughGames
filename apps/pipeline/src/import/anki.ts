import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { zstdDecompressSync } from 'node:zlib';
import { unzipSync } from 'fflate';
import type { Card } from './cards.ts';

/**
 * Reads the notes of an Anki deck export (.apkg): a zip with a SQLite collection.
 * Supports the old (collection.anki2 / .anki21) and new zstd-compressed (collection.anki21b)
 * formats. Basic notes give front/back; cloze notes give one card per cloze.
 * Media (pictures, sounds) are not imported.
 */
export function readApkg(bytes: Uint8Array): Card[] {
  const files = unzipSync(bytes);
  const name = ['collection.anki21b', 'collection.anki21', 'collection.anki2'].find(
    (n) => files[n],
  );
  const raw = name ? files[name] : undefined;
  if (!name || !raw) throw new Error('Not an Anki deck: no collection inside the .apkg');
  const db = name.endsWith('b') ? new Uint8Array(zstdDecompressSync(raw)) : raw;

  // node:sqlite opens files, so write the collection to a temporary folder.
  const dir = mkdtempSync(join(tmpdir(), 'gl-anki-'));
  const file = join(dir, 'collection.sqlite');
  writeFileSync(file, db);
  const sqlite = new DatabaseSync(file, { readOnly: true });
  try {
    return readCollection(sqlite);
  } finally {
    sqlite.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

function readCollection(db: DatabaseSync): Card[] {
  const deckNames = readDeckNames(db);
  const rows = db
    .prepare(
      `SELECT n.id AS id, n.flds AS flds, MIN(c.did) AS did
       FROM notes n LEFT JOIN cards c ON c.nid = n.id
       GROUP BY n.id ORDER BY n.id`,
    )
    .all() as { id: number; flds: string; did: number | null }[];

  const cards: Card[] = [];
  for (const row of rows) {
    const fields = row.flds.split('\x1f').map(toText);
    const deck = deckNames.get(Number(row.did)) ?? 'Deck';
    const first = fields[0] ?? '';
    if (/\{\{c\d+::/.test(row.flds.split('\x1f')[0] ?? '')) {
      cards.push(...clozeCards(row.flds.split('\x1f')[0] ?? '', deck));
    } else if (first && fields[1]) {
      cards.push({ front: first, back: fields[1], deck });
    }
  }
  return cards;
}

/** Deck names: the `decks` table in new collections, JSON in `col.decks` in old ones. */
function readDeckNames(db: DatabaseSync): Map<number, string> {
  const names = new Map<number, string>();
  try {
    for (const d of db.prepare('SELECT id, name FROM decks').all() as {
      id: number;
      name: string;
    }[]) {
      names.set(Number(d.id), cleanDeckName(d.name));
    }
    if (names.size > 0) return names;
  } catch {
    // Old schema.
  }
  try {
    const col = db.prepare('SELECT decks FROM col').get() as { decks?: string } | undefined;
    for (const d of Object.values(JSON.parse(col?.decks ?? '{}')) as {
      id: number;
      name: string;
    }[]) {
      names.set(Number(d.id), cleanDeckName(d.name));
    }
  } catch {
    // No deck names: everything goes to "Deck".
  }
  return names;
}

/** "Languages::Spanish" → "Spanish"; new collections separate levels with \x1f. */
const cleanDeckName = (name: string) =>
  name.replaceAll('\x1f', '::').split('::').at(-1)?.trim() || 'Deck';

/** One card per cloze number: "{{c1::Paris}} is the capital" → "____ is the capital" / "Paris". */
export function clozeCards(field: string, deck: string): Card[] {
  const numbers = [...new Set([...field.matchAll(/\{\{c(\d+)::/g)].map((m) => m[1]))];
  return numbers.flatMap((n) => {
    let answer = '';
    const front = field.replace(/\{\{c(\d+)::(.*?)(?:::(.*?))?\}\}/g, (_m, num, text) => {
      if (num === n) {
        answer = answer ? `${answer} … ${text}` : text;
        return '____';
      }
      return text;
    });
    const card = { front: toText(front), back: toText(answer), deck, cloze: true };
    return card.front.includes('____') && card.back ? [card] : [];
  });
}

/** Anki fields are HTML: keep the text only. */
export function toText(html: string): string {
  return html
    .replace(/\[sound:[^\]]*\]/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
