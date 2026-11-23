import type { Fact, PackManifest, Question } from '@game-learning/content';

/** One flashcard from any source (Anki, CSV, Quizlet). Plain text, no HTML. */
export interface Card {
  front: string;
  back: string;
  /** Deck or group name; one unit/lesson per deck. */
  deck: string;
  /** Anki cloze cards: the front has "____" where the answer was. */
  cloze?: boolean;
}

export interface ImportOptions {
  id: string;
  title: string;
  language: string;
  /** Make typed-answer questions instead of multiple choice where the answer is short. */
  typed?: boolean;
  /** Where the cards came from (shown in pack.json). */
  sourceTitle: string;
  license?: string;
}

export interface ImportedPack {
  manifest: PackManifest;
  facts: Fact[];
  questions: Question[];
}

const CARDS_PER_LESSON = 25;

/**
 * Turns flashcards into a content pack: one fact per card, one question per card.
 * - Cloze cards and short answers (with --typed): typed answers.
 * - Others: multiple choice, with wrong choices taken from other cards' answers in the deck
 *   (similar length first, so the right one does not stand out).
 */
export function cardsToPack(cards: Card[], options: ImportOptions): ImportedPack {
  const decks = new Map<string, Card[]>();
  for (const card of cards) decks.set(card.deck, [...(decks.get(card.deck) ?? []), card]);

  const units: PackManifest['units'] = [];
  const facts: Fact[] = [];
  const questions: Question[] = [];
  let unitNumber = 0;

  for (const [deck, deckCards] of decks) {
    unitNumber++;
    const unitId = `u${unitNumber}`;
    const lessons: PackManifest['units'][number]['lessons'] = [];
    for (let start = 0; start < deckCards.length; start += CARDS_PER_LESSON) {
      const lessonNumber = lessons.length + 1;
      const lessonId = `${unitId}-l${lessonNumber}`;
      const chunk = deckCards.slice(start, start + CARDS_PER_LESSON);
      const page = start / CARDS_PER_LESSON + 1;
      lessons.push({
        id: lessonId,
        title: deckCards.length > CARDS_PER_LESSON ? `${deck} (${lessonNumber})` : deck,
        pages: [page, page],
      });
      chunk.forEach((card, i) => {
        const n = String(i + 1).padStart(2, '0');
        const factId = `${lessonId}-f${n}`;
        facts.push({
          id: factId,
          unitId,
          lessonId,
          statement: card.cloze
            ? card.front.replace('____', card.back)
            : `${card.front}: ${card.back}`,
          kind: 'definition',
          pages: [page],
          importance: 'core',
        });
        questions.push(toQuestion(card, `${lessonId}-q${n}`, factId, deckCards, options));
      });
    }
    units.push({ id: unitId, title: deck, lessons });
  }

  return {
    manifest: {
      formatVersion: 1,
      id: options.id,
      title: options.title,
      language: options.language,
      subject: 'imported',
      audience: {},
      source: { title: options.sourceTitle, pageOffset: 0 },
      ...(options.license ? { license: options.license } : {}),
      units,
    },
    facts,
    questions,
  };
}

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

function toQuestion(
  card: Card,
  id: string,
  factId: string,
  deck: Card[],
  options: ImportOptions,
): Question {
  const base = { id, factIds: [factId], explanation: `${card.front}: ${card.back}`, difficulty: 1 };
  if (card.cloze || (options.typed && words(card.back) <= 4)) {
    return {
      ...base,
      type: 'typed',
      prompt: card.front,
      answers: card.back.split(/\s*[;/|]\s*/).filter(Boolean),
      explanation: card.cloze ? card.front.replace('____', card.back) : base.explanation,
    };
  }
  const wrong = distractors(card, deck, 3);
  if (wrong.length < 2) {
    // A deck too small for wrong choices: ask the player to type the answer.
    return { ...base, type: 'typed', prompt: card.front, answers: [card.back] };
  }
  const choices = [card.back, ...wrong];
  // Put the right answer at a position that depends on the card, so it is not always first.
  const answerIndex = hash(id) % choices.length;
  [choices[0], choices[answerIndex]] = [choices[answerIndex] as string, choices[0] as string];
  return { ...base, type: 'multiple-choice', prompt: card.front, choices, answerIndex };
}

/** Other answers from the same deck, closest in length first (deterministic). */
function distractors(card: Card, deck: Card[], count: number): string[] {
  const others = [...new Set(deck.map((c) => c.back))].filter(
    (back) => back.toLowerCase() !== card.back.toLowerCase(),
  );
  return others
    .map((back) => ({
      back,
      score: Math.abs(back.length - card.back.length) + (hash(back + card.front) % 7),
    }))
    .sort((a, b) => a.score - b.score)
    .slice(0, count)
    .map((o) => o.back);
}

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  return h;
}
