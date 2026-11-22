import type { Question } from '@game-learning/content';

/** Choices that must stay where the author put them ("all of the above" is always last). */
const ORDER_MATTERS = /\b(above|below)\b|ما سبق|مما سبق/i;

/**
 * Spreads the right answers of multiple-choice questions evenly over the positions, so a player
 * cannot win by always pressing 1. AI models put the right answer first far too often.
 *
 * Deterministic and minimal: a question keeps its order while its answer position is among the
 * least used so far; otherwise its right answer swaps places with the choice in the least used
 * position. Returns the new list and the ids of questions whose choices moved (their audio is
 * out of date).
 */
export function balanceAnswers(questions: Question[]): {
  questions: Question[];
  changed: string[];
} {
  const counts: number[] = [];
  const changed: string[] = [];
  const result = questions.map((question) => {
    if (question.type !== 'multiple-choice') return question;
    const n = question.choices.length;
    for (let i = counts.length; i < n; i++) counts.push(0);
    if (question.choices.some((c) => ORDER_MATTERS.test(c))) {
      counts[question.answerIndex] = (counts[question.answerIndex] ?? 0) + 1;
      return question;
    }
    const used = counts.slice(0, n);
    const least = Math.min(...used);
    let target = question.answerIndex;
    if ((used[target] ?? 0) > least) {
      // Several positions may tie; pick one from the id so runs are repeatable but varied.
      const candidates = used.flatMap((c, i) => (c === least ? [i] : []));
      target = candidates[hash(question.id) % candidates.length] ?? target;
    }
    counts[target] = (counts[target] ?? 0) + 1;
    if (target === question.answerIndex) return question;
    const choices = [...question.choices];
    [choices[target], choices[question.answerIndex]] = [
      choices[question.answerIndex] as string,
      choices[target] as string,
    ];
    changed.push(question.id);
    return { ...question, choices, answerIndex: target };
  });
  return { questions: result, changed };
}

/** Share of multiple-choice answers at each position, e.g. [0.77, 0.19, 0.04]. */
export function answerPositions(questions: Question[]): number[] {
  const counts: number[] = [];
  let total = 0;
  for (const q of questions) {
    if (q.type !== 'multiple-choice') continue;
    counts[q.answerIndex] = (counts[q.answerIndex] ?? 0) + 1;
    total++;
  }
  return Array.from(counts, (c) => (total ? (c ?? 0) / total : 0));
}

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  return h;
}
