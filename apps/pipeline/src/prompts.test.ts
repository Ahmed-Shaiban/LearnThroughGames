import type { Fact, Question } from '@game-learning/content';
import { describe, expect, it } from 'vitest';
import { questionsAsText, unitFactsAsText } from './prompts.ts';

const fact = (id: string, lessonId: string): Fact => ({
  id,
  unitId: 'u1',
  lessonId,
  statement: `Statement ${id}`,
  kind: 'definition',
  pages: [1],
  importance: 'core',
});

describe('questionsAsText', () => {
  it('marks the answer key for each question type', () => {
    const questions: Question[] = [
      {
        id: 'q1',
        type: 'multiple-choice',
        factIds: ['f1'],
        prompt: 'Which?',
        choices: ['A', 'B'],
        answerIndex: 1,
        explanation: '',
        difficulty: 1,
      },
      {
        id: 'q2',
        type: 'true-false',
        factIds: ['f2'],
        prompt: 'True?',
        answer: false,
        explanation: '',
        difficulty: 1,
      },
    ];
    expect(questionsAsText(questions)).toBe(
      [
        '- q1 [facts: f1] Which?',
        '  ( ) A',
        '  (✓) B',
        '- q2 [facts: f2] True?',
        '  answer key: false',
      ].join('\n'),
    );
  });
});

describe('unitFactsAsText', () => {
  it('lists this lesson first, then the rest of the unit', () => {
    const text = unitFactsAsText([fact('a', 'l2'), fact('b', 'l1')], 'l1');
    expect(text.indexOf('Statement b')).toBeLessThan(text.indexOf('Other lessons'));
    expect(text.indexOf('Other lessons')).toBeLessThan(text.indexOf('Statement a'));
  });

  it('has no "other lessons" part for a one-lesson unit', () => {
    expect(unitFactsAsText([fact('a', 'l1')], 'l1')).not.toContain('Other lessons');
  });
});
