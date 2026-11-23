import { Pack } from '@game-learning/content/fs';
import { DeathRecovery, Engine } from '@game-learning/core';
import { FileProgressStore, progressFile } from './progress-store.ts';
import { Hub, type HubOptions } from './server.ts';

export interface CreateHubOptions extends Omit<HubOptions, 'engine'> {
  /** Folder of the content pack to study. */
  packDir: string;
  /** Seconds between two death questions. */
  cooldownSeconds?: number;
  /** Geo (or other currency) granted for a right answer, when the game supports it. */
  currencyReward?: number;
  /** When false, rewards stay in the companion (XP only). */
  rewardsInGame?: boolean;
  /** Read questions aloud when the pack has audio (default true). */
  voice?: boolean;
  /** Let games that can draw questions show them in the game (default true). */
  inGameQuestions?: boolean;
}

/** Wires a hub from a content pack with the default mechanics and rewards. */
export async function createHub(options: CreateHubOptions) {
  const pack = new Pack(options.packDir);
  const manifest = await pack.manifest();
  const questions = await pack.readQuestions();
  const lessons = await pack.readLessons();
  const store = new FileProgressStore(progressFile(manifest.id));
  const engine = new Engine({
    pack: { id: manifest.id, title: manifest.title, language: manifest.language },
    questions,
    lessons,
    store,
    inGameQuestions: options.inGameQuestions ?? true,
    // `hub` is created below; questions are only asked after it has started.
    audioUrl: (id) => (options.voice === false ? undefined : hub.audioUrl(id)),
    mechanics: [new DeathRecovery({ cooldownMs: (options.cooldownSeconds ?? 30) * 1000 })],
    rewards: {
      xpForCorrect: 10,
      effects:
        options.rewardsInGame === false
          ? []
          : [{ name: 'currency.grant', amount: options.currencyReward ?? 50 }],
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
