import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Question } from '@game-learning/content';
import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { clozeCards, readApkg, toText } from './anki.ts';
import { type Card, cardsToPack } from './cards.ts';
import { parseCardsCsv } from './csv.ts';

const options = { id: 'deck', title: 'Deck', language: 'en', sourceTitle: 'test' };

describe('parseCardsCsv', () => {
  it('reads CSV with a header, quotes and commas inside answers', () => {
    const cards = parseCardsCsv(
      'question,answer\nCapital of France,Paris\n"Big, red planet?","Mars, the red one"\n',
      'Geo',
    );
    expect(cards).toEqual([
      { front: 'Capital of France', back: 'Paris', deck: 'Geo' },
      { front: 'Big, red planet?', back: 'Mars, the red one', deck: 'Geo' },
    ]);
  });

  it('reads Quizlet tab-separated exports and a deck column', () => {
    const cards = parseCardsCsv(
      'perro\tdog\tAnimals\ngato\tcat\tAnimals\r\nrojo\tred\n',
      'Spanish',
    );
    expect(cards.map((c) => c.deck)).toEqual(['Animals', 'Animals', 'Spanish']);
    expect(cards[1]).toMatchObject({ front: 'gato', back: 'cat' });
  });
});

describe('Anki helpers', () => {
  it('turns HTML fields into text', () => {
    expect(toText('<b>Hola</b>&nbsp;mundo<br>[sound:x.mp3]')).toBe('Hola mundo');
  });

  it('makes one card per cloze number', () => {
    const cards = clozeCards('{{c1::Paris}} is the capital of {{c2::France::country}}', 'Geo');
    expect(cards).toEqual([
      { front: '____ is the capital of France', back: 'Paris', deck: 'Geo', cloze: true },
      { front: 'Paris is the capital of ____', back: 'France', deck: 'Geo', cloze: true },
    ]);
  });
});

describe('cardsToPack', () => {
  const deck: Card[] = ['dog', 'cat', 'red', 'house', 'water'].map((back, i) => ({
    front: `word ${i}`,
    back,
    deck: 'Spanish',
  }));

  it('makes valid multiple-choice questions with answers spread over positions', () => {
    const pack = cardsToPack(deck, options);
    expect(pack.facts).toHaveLength(5);
    for (const q of pack.questions) expect(Question.safeParse(q).success).toBe(true);
    const positions = new Set(
      pack.questions.map((q) => (q.type === 'multiple-choice' ? q.answerIndex : -1)),
    );
    expect(positions.size).toBeGreaterThan(1);
    const first = pack.questions[0];
    if (first?.type !== 'multiple-choice') throw new Error('expected multiple choice');
    expect(first.choices[first.answerIndex]).toBe('dog');
  });

  it('makes typed questions with --typed and for cloze cards', () => {
    const typed = cardsToPack(deck, { ...options, typed: true });
    expect(typed.questions.every((q) => q.type === 'typed')).toBe(true);
    const cloze = cardsToPack(clozeCards('{{c1::Paris}} is in France', 'Geo'), options);
    expect(cloze.questions[0]).toMatchObject({ type: 'typed', answers: ['Paris'] });
    expect(cloze.facts[0]?.statement).toBe('Paris is in France');
  });

  it('splits big decks into lessons of 25 cards, one unit per deck', () => {
    const big = Array.from({ length: 60 }, (_, i) => ({
      front: `q${i}`,
      back: `a${i}`,
      deck: 'Big',
    }));
    const pack = cardsToPack([...big, { front: 'x', back: 'y', deck: 'Small' }], options);
    expect(pack.manifest.units.map((u) => u.lessons.length)).toEqual([3, 1]);
  });
});

describe('readApkg', () => {
  it('reads basic and cloze notes from an old-format Anki export', () => {
    const dir = mkdtempSync(join(tmpdir(), 'gl-apkg-test-'));
    const file = join(dir, 'collection.anki2');
    const db = new DatabaseSync(file);
    db.exec(`CREATE TABLE col (decks TEXT);
      CREATE TABLE notes (id INTEGER PRIMARY KEY, flds TEXT);
      CREATE TABLE cards (id INTEGER PRIMARY KEY, nid INTEGER, did INTEGER);`);
    db.prepare('INSERT INTO col VALUES (?)').run(
      JSON.stringify({ '7': { id: 7, name: 'Languages::Spanish' } }),
    );
    db.prepare('INSERT INTO notes VALUES (?, ?)').run(1, 'perro\x1f<b>dog</b>');
    db.prepare('INSERT INTO notes VALUES (?, ?)').run(2, '{{c1::Madrid}} is in Spain\x1f');
    db.prepare('INSERT INTO cards VALUES (?, ?, ?)').run(10, 1, 7);
    db.prepare('INSERT INTO cards VALUES (?, ?, ?)').run(11, 2, 7);
    db.close();
    const apkg = zipSync({ 'collection.anki2': new Uint8Array(readFileSync(file)) });
    rmSync(dir, { recursive: true, force: true });

    expect(readApkg(apkg)).toEqual([
      { front: 'perro', back: 'dog', deck: 'Spanish' },
      { front: '____ is in Spain', back: 'Madrid', deck: 'Spanish', cloze: true },
    ]);
  });
});
