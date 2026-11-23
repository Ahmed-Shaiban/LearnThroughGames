import type { Question } from '@game-learning/content';
import type { GameEvent, GameHello } from '@game-learning/protocol';
import { describe, expect, it } from 'vitest';
import { Engine, MemoryProgressStore } from './engine.ts';
import { EventQuestions, type Mechanic, TimedQuestions } from './mechanics.ts';

const questions: Question[] = [
  {
    id: 'q1',
    type: 'true-false',
    factIds: ['f1'],
    prompt: 'Bones are hard.',
    answer: true,
    explanation: '',
    difficulty: 1,
  },
];

const hello: GameHello = {
  type: 'hello',
  protocol: '1',
  role: 'game',
  token: 't',
  integration: { id: 'sim', name: 'Sim', version: '0' },
  game: { id: 'sim', name: 'Sim' },
  capabilities: { events: ['player.rested', 'area.entered'], effects: [] },
};

let n = 0;
const event = (name: string): GameEvent => ({
  type: 'event',
  id: `e${++n}`,
  name,
  at: new Date().toISOString(),
});

function setup(mechanics: Mechanic[], connect = true) {
  let now = new Date('2026-11-23T12:00:00Z');
  const engine = new Engine({
    pack: { id: 'p', title: 'P', language: 'en' },
    questions,
    store: new MemoryProgressStore(),
    mechanics,
    rewards: { xpForCorrect: 10, effects: [] },
    clock: () => now,
  });
  if (connect) engine.gameConnected(hello);
  const challenges = (out: ReturnType<Engine['tick']>) =>
    out.filter((o) => o.message.type === 'challenge').map((o) => o.message);
  return {
    engine,
    challenges,
    advance: (ms: number) => {
      now = new Date(now.getTime() + ms);
    },
    dismissActive: () => {
      const active = engine.activeChallenge;
      if (active) engine.handleDismiss(active.id);
    },
  };
}

describe('EventQuestions', () => {
  it('asks on its events only, with a cooldown', () => {
    const t = setup([
      new EventQuestions({ id: 'bench', events: ['player.rested'], cooldownMs: 60_000 }),
    ]);
    expect(t.challenges(t.engine.handleGameEvent('sim', event('area.entered')))).toHaveLength(0);
    const first = t.challenges(t.engine.handleGameEvent('sim', event('player.rested')));
    expect(first[0]).toMatchObject({ reason: 'player.rested' });
    t.dismissActive();
    t.advance(30_000);
    expect(t.challenges(t.engine.handleGameEvent('sim', event('player.rested')))).toHaveLength(0);
    t.advance(31_000);
    expect(t.challenges(t.engine.handleGameEvent('sim', event('player.rested')))).toHaveLength(1);
  });
});

describe('TimedQuestions', () => {
  it('asks every N minutes while a game is connected', () => {
    const t = setup([new TimedQuestions({ everyMs: 5 * 60_000 })]);
    expect(t.challenges(t.engine.tick())).toHaveLength(0); // starts the clock
    t.advance(4 * 60_000);
    expect(t.challenges(t.engine.tick())).toHaveLength(0);
    t.advance(60_000);
    expect(t.challenges(t.engine.tick())[0]).toMatchObject({ reason: 'timer' });
  });

  it('does nothing without a game', () => {
    const t = setup([new TimedQuestions({ everyMs: 1000 })], false);
    t.engine.tick();
    t.advance(10_000);
    expect(t.challenges(t.engine.tick())).toHaveLength(0);
  });

  it('does not stack questions', () => {
    const t = setup([new TimedQuestions({ everyMs: 1000 })]);
    t.engine.tick();
    t.advance(1000);
    expect(t.challenges(t.engine.tick())).toHaveLength(1);
    t.advance(1000);
    expect(t.challenges(t.engine.tick())).toHaveLength(0);
  });
});

describe('WarmUp', () => {
  it('asks N questions in a row once a game is connected, with a pause after each', async () => {
    const { WarmUp } = await import('./mechanics.ts');
    const t = setup([new WarmUp({ questions: 2, gapMs: 5000 })]);
    const first = t.challenges(t.engine.tick());
    expect(first[0]).toMatchObject({ reason: 'warm-up' });
    t.dismissActive();
    t.engine.tick(); // the dismissal is seen; wait for the gap
    t.advance(2000);
    expect(t.challenges(t.engine.tick())).toHaveLength(0);
    t.advance(6000);
    expect(t.challenges(t.engine.tick())).toHaveLength(1);
    t.dismissActive();
    t.advance(10_000);
    expect(t.challenges(t.engine.tick())).toHaveLength(0); // only two
  });

  it('waits for a game', async () => {
    const { WarmUp } = await import('./mechanics.ts');
    const t = setup([new WarmUp({ questions: 3 })], false);
    expect(t.challenges(t.engine.tick())).toHaveLength(0);
  });
});
