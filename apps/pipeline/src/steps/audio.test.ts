import type { Question } from '@game-learning/content';
import { describe, expect, it } from 'vitest';
import { speechText } from './audio.ts';

const mcq: Question = {
  id: 'q1',
  type: 'multiple-choice',
  factIds: ['f1'],
  prompt: 'ما وحدة بناء الكائن الحي؟',
  choices: ['الحجر', 'الخلية', 'العدسة'],
  answerIndex: 1,
  explanation: '',
  difficulty: 1,
};

describe('speechText', () => {
  it('reads the prompt and numbers the choices like the answer keys', () => {
    expect(speechText(mcq, 'ar')).toBe(
      ['ما وحدة بناء الكائن الحي؟', '', 'واحد: الحجر.', 'اثنان: الخلية.', 'ثلاثة: العدسة.'].join(
        '\n',
      ),
    );
  });

  it('asks "true or false" in the pack language', () => {
    const tf: Question = { ...mcq, type: 'true-false', prompt: 'The Sun is a star.', answer: true };
    expect(speechText(tf, 'en')).toBe(['The Sun is a star.', '', 'True or false?'].join('\n'));
  });
});
