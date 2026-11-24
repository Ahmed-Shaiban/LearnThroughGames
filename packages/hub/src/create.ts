import { Pack } from '@game-learning/content/fs';
import {
  BenchLesson,
  DeathRecovery,
  Engine,
  EventQuestions,
  LoadingFacts,
  type Mechanic,
  NpcFacts,
  TimedQuestions,
  WarmUp,
} from '@game-learning/core';
import { FileProgressStore, progressFile } from './progress-store.ts';
import { Hub, type HubOptions } from './server.ts';

export interface CreateHubOptions extends Omit<HubOptions, 'engine'> {
  /** Folder of the content pack to study. */
  packDir: string;
  /** Seconds between two death questions. */
  cooldownSeconds?: number;
  /** Which moments ask a question (default: deaths and benches). */
  triggers?: Partial<Triggers>;
  /** Geo (or other currency) granted for a right answer, when the game supports it. */
  currencyReward?: number;
  /** When false, rewards stay in the companion (XP only). */
  rewardsInGame?: boolean;
  /** Geo grows with the answer streak and mastery (default false). */
  knowledgeBonus?: boolean;
  /** Read questions aloud when the pack has audio (default true). */
  voice?: boolean;
  /** Let games that can draw questions show them in the game (default true). */
  inGameQuestions?: boolean;
  /** Seconds to answer (0 = no limit). */
  answerSeconds?: number;
  /** Questions per day (0 = none). */
  dailyGoal?: number;
  /** Hints per question (0 = none). */
  hints?: number;
  /** Study breaks (off when everyMinutes is 0). */
  studyBreak?: {
    everyMinutes: number;
    unlock: 'right-answers' | 'questions' | 'minutes';
    amount: number;
    skippable: boolean;
  };
}

/** Wires a hub from a content pack with the default mechanics and rewards. */
export async function createHub(options: CreateHubOptions) {
  const pack = new Pack(options.packDir);
  const manifest = await pack.manifest();
  const questions = await pack.readQuestions();
  const lessons = await pack.readLessons();
  const facts = pack.has('facts.json') ? await pack.readFacts() : [];
  const store = new FileProgressStore(progressFile(manifest.id));
  const engine = new Engine({
    pack: { id: manifest.id, title: manifest.title, language: manifest.language },
    questions,
    lessons,
    facts,
    store,
    inGameQuestions: options.inGameQuestions ?? true,
    dailyGoal: options.dailyGoal ?? 0,
    answerSeconds: options.answerSeconds ?? 0,
    hints: options.hints ?? 0,
    ...(options.studyBreak && options.studyBreak.everyMinutes > 0
      ? {
          studyBreak: {
            everyMs: options.studyBreak.everyMinutes * 60_000,
            unlock: options.studyBreak.unlock,
            amount: options.studyBreak.amount,
            skippable: options.studyBreak.skippable,
          },
        }
      : {}),
    // `hub` is created below; questions are only asked after it has started.
    audioUrl: (id) => (options.voice === false ? undefined : hub.audioUrl(id)),
    mechanics: mechanicsFor({ ...DEFAULT_TRIGGERS, ...options.triggers }, options.cooldownSeconds),
    rewards: {
      xpForCorrect: 10,
      effects:
        options.rewardsInGame === false
          ? []
          : [{ name: 'currency.grant', amount: options.currencyReward ?? 50 }],
      knowledgeBonus: options.knowledgeBonus ?? false,
    },
  });
  const hub: Hub = new Hub({ ...options, engine, audioDir: pack.path('audio') });
  await hub.start();
  return {
    hub,
    manifest,
    packDir: options.packDir,
    questions: questions.length,
    /** Saves progress now (before reading it for a report). */
    flushProgress: () => store.flush(),
    async stop() {
      store.flush();
      await hub.stop();
    },
  };
}

export interface Triggers {
  askOnDeath: boolean;
  askAtBench: boolean;
  askOnNewArea: boolean;
  askBeforeBoss: boolean;
  /** 0 = never. */
  askEveryMinutes: number;
  /** Review questions in a row when the game starts; 0 = none. */
  warmUpQuestions: number;
  /** At a bench, a short lesson before the question (needs askAtBench). */
  lessonAtBench: boolean;
  /** A fact while the game loads. */
  factsOnLoading: boolean;
  /** How often talking to an NPC brings a fact. */
  npcFacts: 'off' | 'sometimes' | 'often';
}

export const DEFAULT_TRIGGERS: Triggers = {
  askOnDeath: true,
  askAtBench: true,
  askOnNewArea: false,
  askBeforeBoss: false,
  askEveryMinutes: 0,
  warmUpQuestions: 0,
  lessonAtBench: false,
  factsOnLoading: true,
  npcFacts: 'sometimes',
};

/** The game modes for the chosen moments. Event names are the standard ones in PROTOCOL.md. */
export function mechanicsFor(triggers: Triggers, cooldownSeconds = 30): Mechanic[] {
  const mechanics: Mechanic[] = [];
  if (triggers.askOnDeath)
    mechanics.push(new DeathRecovery({ cooldownMs: cooldownSeconds * 1000 }));
  if (triggers.askAtBench) {
    mechanics.push(
      triggers.lessonAtBench
        ? new BenchLesson({ cooldownMs: 60_000 })
        : new EventQuestions({ id: 'bench', events: ['player.rested'], cooldownMs: 60_000 }),
    );
  }
  if (triggers.factsOnLoading) mechanics.push(new LoadingFacts({ cooldownMs: 20_000 }));
  if (triggers.npcFacts !== 'off') {
    mechanics.push(new NpcFacts({ chance: triggers.npcFacts === 'often' ? 0.8 : 0.33 }));
  }
  if (triggers.askOnNewArea) {
    mechanics.push(
      new EventQuestions({ id: 'new-area', events: ['area.entered'], cooldownMs: 120_000 }),
    );
  }
  if (triggers.askBeforeBoss) {
    mechanics.push(
      new EventQuestions({ id: 'boss', events: ['boss.started'], cooldownMs: 60_000 }),
    );
  }
  if (triggers.warmUpQuestions > 0) {
    mechanics.push(new WarmUp({ questions: triggers.warmUpQuestions }));
  }
  if (triggers.askEveryMinutes > 0) {
    mechanics.push(new TimedQuestions({ everyMs: triggers.askEveryMinutes * 60_000 }));
  }
  return mechanics;
}
