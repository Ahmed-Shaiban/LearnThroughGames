import type { Question } from '@game-learning/content';
import { describe, expect, it } from 'vitest';
import { answerPositions, balanceAnswers } from './balance.ts';

const mcq = (id: string, answerIndex = 0, choices = ['A', 'B', 'C']): Question => ({
  id,
  type: 'multiple-choice',
  factIds: ['f1'],
  prompt: `Question ${id}?`,
  choices,
  answerIndex,
  explanation: '',
  difficulty: 1,
});

describe('balanceAnswers', () => {
  it('spreads answers that were all first over every position', () => {
    const input = Array.from({ length: 30 }, (_, i) => mcq(`q${i}`));
    const { questions } = balanceAnswers(input);
    expect(answerPositions(questions)).toEqual([1 / 3, 1 / 3, 1 / 3]);
  });

  it('keeps the right answer text right', () => {
    const input = Array.from({ length: 9 }, (_, i) => mcq(`q${i}`, 0, [`right ${i}`, 'x', 'y']));
    const { questions } = balanceAnswers(input);
    for (const [i, q] of questions.entries()) {
      if (q.type !== 'multiple-choice') throw new Error('type changed');
      expect(q.choices[q.answerIndex]).toBe(`right ${i}`);
      expect([...q.choices].sort()).toEqual([`right ${i}`, 'x', 'y'].sort());
    }
  });

  it('changes nothing when the answers are already spread', () => {
    const input = [mcq('a', 0), mcq('b', 1), mcq('c', 2), mcq('d', 1), mcq('e', 0), mcq('f', 2)];
    expect(balanceAnswers(input).changed).toEqual([]);
  });

  it('is repeatable', () => {
    const input = Array.from({ length: 12 }, (_, i) => mcq(`q${i}`));
    expect(balanceAnswers(input)).toEqual(balanceAnswers(input));
  });

  it('leaves "all of the above" questions alone', () => {
    const input = [
      mcq('a', 2, ['A', 'B', 'All of the above']),
      mcq('b', 2, ['أ', 'ب', 'كل ما سبق']),
    ];
    expect(balanceAnswers(input).changed).toEqual([]);
  });

  it('leaves true-false questions alone', () => {
    const tf: Question = { ...mcq('t'), type: 'true-false', answer: true } as Question;
    expect(balanceAnswers([tf]).questions[0]).toBe(tf);
  });
});
