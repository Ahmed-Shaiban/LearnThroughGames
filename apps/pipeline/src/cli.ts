#!/usr/bin/env -S npx tsx
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pack } from '@game-learning/content/fs';
import { GeminiProvider, geminiKeysFromEnv, type LlmProvider } from '@game-learning/providers';
import { Command } from 'commander';
import type { StepContext } from './context.ts';
import { audio } from './steps/audio.ts';
import { check } from './steps/check.ts';
import { facts } from './steps/facts.ts';
import { questions } from './steps/questions.ts';
import { read } from './steps/read.ts';
import { rework } from './steps/rework.ts';
import { verify } from './steps/verify.ts';

// `all` runs them in this order. `audio` needs a text-to-speech model; `check` is offline.
const STEPS = { read, facts, rework, verify, questions, audio, check } as const;
type StepName = keyof typeof STEPS;

loadEnv();

/** Shared Gemini connection (see gemini() below), created on first use. */
let geminiInstance: GeminiProvider | undefined;

const program = new Command()
  .name('gl-pipeline')
  .description('Turn a book into a content pack: read → facts → rework → verify → questions')
  .argument('<step>', `one of: ${Object.keys(STEPS).join(', ')}, all`)
  .requiredOption('-p, --pack <dir>', 'content pack folder (contains pack.json)')
  .option('-u, --unit <id>', 'only this unit')
  .option('-m, --model <name>', 'model name', process.env.GL_MODEL ?? 'gemini-flash-latest')
  .option('-f, --force', 'redo steps even if their output exists', false)
  .action(
    async (step: string, opts: { pack: string; unit?: string; model: string; force: boolean }) => {
      const names: StepName[] =
        step === 'all' ? (Object.keys(STEPS) as StepName[]) : [assertStep(step)];
      const log = (message: string) =>
        console.log(`[${new Date().toLocaleTimeString()}] ${message}`);
      // pnpm runs scripts inside the package folder; resolve the path from where the user typed it.
      const pack = new Pack(resolve(process.env.INIT_CWD ?? process.cwd(), opts.pack));
      const ctx: StepContext = {
        pack,
        manifest: await pack.manifest(),
        llm: lazyLlm(() => gemini(opts.model, log)),
        tts: { id: 'lazy', speak: (text, o) => gemini(opts.model, log).speak(text, o) },
        force: opts.force,
        log,
        ...(opts.unit ? { unit: opts.unit } : {}),
      };
      log(`pack "${ctx.manifest.title}", model ${opts.model}`);
      for (const name of names) await STEPS[name](ctx);
    },
  );

await program.parseAsync();

function assertStep(step: string): StepName {
  if (step in STEPS) return step as StepName;
  throw new Error(`Unknown step "${step}". Use one of: ${Object.keys(STEPS).join(', ')}, all`);
}

/** Loads the repo-root .env (secrets stay out of the shell history and out of git). */
function loadEnv() {
  for (let dir = process.cwd(), i = 0; i < 5; i++, dir = resolve(dir, '..')) {
    const file = resolve(dir, '.env');
    if (existsSync(file)) {
      process.loadEnvFile(file);
      return;
    }
  }
}

/** One Gemini connection for text and speech, created on first use. */
function gemini(model: string, log: (message: string) => void): GeminiProvider {
  geminiInstance ??= new GeminiProvider({
    apiKeys: geminiKeysFromEnv(),
    model,
    log,
    ...(process.env.GL_TTS_MODEL ? { ttsModel: process.env.GL_TTS_MODEL } : {}),
    ...(process.env.GL_VOICE ? { voice: process.env.GL_VOICE } : {}),
  });
  return geminiInstance;
}

/** Creates the AI provider on first use, so offline steps (check) work without an API key. */
function lazyLlm(create: () => LlmProvider): LlmProvider {
  let instance: LlmProvider | undefined;
  const get = () => {
    instance ??= create();
    return instance;
  };
  return {
    id: 'lazy',
    generateText: (req) => get().generateText(req),
    generateJson: (req) => get().generateJson(req),
  };
}
