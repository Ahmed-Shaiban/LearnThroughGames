import type { Lesson, Question } from '@game-learning/content';
import type { GameHello, HintMessage } from '@game-learning/protocol';
import { describe, expect, it } from 'vitest';
import { Engine, MemoryProgressStore } from './engine.ts';
import { hintSteps } from './hints.ts';
import { EventQuestions } from './mechanics.ts';

const base = { factIds: ['f1'], explanation: '', difficulty: 1 };
const mc: Question = {
  ...base,
  id: 'mc',
  type: 'multiple-choice',
  prompt: 'Biggest planet?',
  choices: ['Mars', 'Jupiter', 'Earth', 'Venus'],
  answerIndex: 1,
};
const lessons = [
  {
    sourceLessonId: 'l1',
    title: 'Planets',
    sections: [
      { kind: 'explain', title: 'Giants', body: 'Jupiter is the biggest.', factIds: ['f1'] },
    ],
  },
] as unknown as Lesson[];

describe('hintSteps', () => {
  it('greys out wrong choices one at a time, keeps two, then shows the lesson part', () => {
    const steps = hintSteps(mc, lessons, 'en', () => 0.3);
    expect(steps).toHaveLength(3);
    const removed = steps.flatMap((s) => ('removeChoice' in s ? [s.removeChoice] : []));
    expect(removed).toHaveLength(2);
    expect(removed).not.toContain(1);
    expect(steps[2]).toEqual({ text: 'Jupiter is the biggest.', title: 'Giants' });
  });

  it('gives the first letter of a typed answer, never the answer', () => {
    const typed: Question = { ...base, id: 't', type: 'typed', prompt: '?', answers: ['الخلية'] };
    const [first] = hintSteps(typed, [], 'ar');
    expect(first).toEqual({ text: 'تبدأ بحرف «ا» (6 أحرف).' });
  });

  it('gives the first item of an ordering and one pair of a matching', () => {
    const ordering: Question = {
      ...base,
      id: 'o',
      type: 'ordering',
      prompt: '?',
      items: ['a', 'b', 'c'],
    };
    expect(hintSteps(ordering, [], 'en')).toEqual([{ text: 'The first one is: a' }]);
    const matching: Question = {
      ...base,
      id: 'm',
      type: 'matching',
      prompt: '?',
      pairs: [
        { left: 'x', right: '1' },
        { left: 'y', right: '2' },
      ],
    };
    expect(hintSteps(matching, [], 'en')).toEqual([{ text: 'x goes with 1.' }]);
  });
});

describe('hints in the engine', () => {
  const hello: GameHello = {
    type: 'hello',
    protocol: '1',
    role: 'game',
    token: 't',
    integration: { id: 'sim', name: 'Sim', version: '0' },
    game: { id: 'sim', name: 'Sim' },
    capabilities: { events: ['player.died'], effects: ['currency.grant'] },
  };

  function setup(hints: number) {
    const store = new MemoryProgressStore();
    const engine = new Engine({
      pack: { id: 'p', title: 'P', language: 'en' },
      questions: [mc],
      lessons,
      store,
      mechanics: [new EventQuestions({ id: 'death', events: ['player.died'], cooldownMs: 0 })],
      rewards: { xpForCorrect: 10, effects: [{ name: 'currency.grant', amount: 50 }] },
      hints,
      random: () => 0.3,
    });
    engine.gameConnected(hello);
    engine.handleGameEvent('sim', {
      type: 'event',
      id: 'e1',
      name: 'player.died',
      at: new Date().toISOString(),
    });
    const challenge = engine.activeChallenge;
    if (!challenge) throw new Error('no question');
    return { engine, store, challenge };
  }

  it('offers no hints when they are off', () => {
    const { engine, challenge } = setup(0);
    expect(challenge.hints).toBeUndefined();
    expect(engine.handleHintRequest(challenge.id)).toEqual([]);
  });

  it('gives hints up to the limit, adding up the greyed-out choices', () => {
    const { engine, challenge } = setup(2);
    expect(challenge.hints).toBe(2);
    const first = engine.handleHintRequest(challenge.id)[0]?.message as HintMessage;
    expect(first).toMatchObject({ type: 'hint', remaining: 1 });
    expect(first.removeChoices).toHaveLength(1);
    const second = engine.handleHintRequest(challenge.id)[0]?.message as HintMessage;
    expect(second.removeChoices).toHaveLength(2);
    expect(second.remaining).toBe(0);
    expect(engine.handleHintRequest(challenge.id)).toEqual([]);
  });

  it('halves the reward for a right answer after a hint', () => {
    const { engine, store, challenge } = setup(1);
    engine.handleHintRequest(challenge.id);
    const out = engine.handleAnswer({
      type: 'answer',
      challengeId: challenge.id,
      answer: { kind: 'choice', index: 1 },
    });
    expect(store.xp).toBe(5);
    const effect = out.find((o) => o.message.type === 'effect')?.message;
    expect(effect).toMatchObject({ params: { amount: 25 } });
  });
});
