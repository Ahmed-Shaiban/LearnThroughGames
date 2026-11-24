import type { Lesson, Question } from '@game-learning/content';
import { learnMoreFor } from './engine.ts';

/** One hint: grey out a wrong choice, or a short clue (never the whole answer). */
export type HintStep = { removeChoice: number } | { text: string; title?: string };

const TEXT = {
  en: {
    startsWith: (letter: string, letters: number) =>
      `It starts with "${letter}" (${letters} letters).`,
    first: (item: string) => `The first one is: ${item}`,
    pair: (left: string, right: string) => `${left} goes with ${right}.`,
  },
  ar: {
    startsWith: (letter: string, letters: number) => `تبدأ بحرف «${letter}» (${letters} أحرف).`,
    first: (item: string) => `الأول هو: ${item}`,
    pair: (left: string, right: string) => `${left} مع ${right}.`,
  },
};

/**
 * The hints a question can give, easiest first. Multiple choice greys out wrong choices one at a
 * time (two always stay); the other kinds give a clue. The lesson part that teaches the question
 * comes last, so reading it is the final hint.
 */
export function hintSteps(
  question: Question,
  lessons: Lesson[],
  language: string,
  random: () => number = Math.random,
): HintStep[] {
  const t = language.startsWith('ar') ? TEXT.ar : TEXT.en;
  const steps: HintStep[] = [];
  switch (question.type) {
    case 'multiple-choice': {
      const wrong = question.choices.map((_, i) => i).filter((i) => i !== question.answerIndex);
      for (let i = wrong.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [wrong[i], wrong[j]] = [wrong[j] as number, wrong[i] as number];
      }
      for (const index of wrong.slice(0, question.choices.length - 2)) {
        steps.push({ removeChoice: index });
      }
      break;
    }
    case 'typed': {
      const answer = (question.answers[0] ?? '').trim();
      const letters = [...answer.replace(/\s/g, '')].length;
      const first = [...answer][0];
      if (first) steps.push({ text: t.startsWith(first, letters) });
      break;
    }
    case 'ordering': {
      const first = question.items[0];
      if (first) steps.push({ text: t.first(first) });
      break;
    }
    case 'matching': {
      const pair = question.pairs[0];
      if (pair) steps.push({ text: t.pair(pair.left, pair.right) });
      break;
    }
    case 'true-false':
      break;
  }
  const section = learnMoreFor(question, lessons);
  if ('learnMore' in section) {
    steps.push({ text: section.learnMore.body, title: section.learnMore.title });
  }
  return steps;
}
