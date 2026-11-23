import type { Lesson, Question } from '@game-learning/content';
import type {
  AnswerMessage,
  ChallengeMessage,
  Effect,
  EffectResult,
  GameEvent,
  GameHello,
  HubToClient,
  StateMessage,
} from '@game-learning/protocol';
import { correctAnswer, isCorrect, toView } from './grading.ts';
import type { Mechanic } from './mechanics.ts';
import { type AnswerStats, addAnswer } from './report.ts';
import { type CardStore, QuestionScheduler } from './scheduler.ts';

/** Player progress. The hub provides a persistent implementation; tests use the in-memory one. */
export interface ProgressStore extends CardStore {
  readonly xp: number;
  readonly streak: number;
  addXp(amount: number): void;
  setStreak(streak: number): void;
  /** Counts each answer for progress reports. Optional: stores without it still work. */
  recordAnswer?(questionId: string, correct: boolean, at: Date): void;
}

export interface RewardRules {
  xpForCorrect: number;
  /** In-game rewards, offered only when the connected game supports the effect. */
  effects: { name: string; amount: number }[];
}

export interface EngineOptions {
  pack: { id: string; title: string; language: string };
  questions: Question[];
  /** Address of the pre-made audio for a question, or undefined if there is none. */
  audioUrl?: (questionId: string) => string | undefined;
  /** The pack's lessons, used for "learn more" after a wrong answer. */
  lessons?: Lesson[];
  store: ProgressStore;
  mechanics: Mechanic[];
  rewards: RewardRules;
  clock?: () => Date;
  /** A question left unanswered this long is dropped when the next event comes (default 60 s). */
  staleChallengeMs?: number;
  /**
   * Let games that can draw questions in their own UI show them (default true). When false,
   * questions stay on the other screens (the overlay) even if the game could show them.
   */
  inGameQuestions?: boolean;
  newId?: () => string;
  /** Randomness for shuffling ordering and matching items (tests pass a fixed one). */
  random?: () => number;
}

/** What a surface can show when it does not say (the first two kinds, from protocol v1.0). */
const BASIC_KINDS: ReadonlySet<string> = new Set(['multiple-choice', 'true-false']);

/** What the engine wants the hub to send. The engine itself does no IO. */
export type Outbound =
  | { to: 'clients'; message: HubToClient }
  | { to: 'game'; integrationId: string; message: Effect };

interface ConnectedGame {
  hello: GameHello;
  effects: Set<string>;
}

interface ActiveChallenge {
  message: ChallengeMessage;
  question: Question;
  integrationId: string | undefined;
  askedAt: number;
}

export class Engine {
  readonly #options: EngineOptions;
  readonly #scheduler: QuestionScheduler;
  readonly #clock: () => Date;
  readonly #newId: () => string;
  readonly #games = new Map<string, ConnectedGame>();
  readonly #seenEvents: string[] = [];
  readonly #pendingEffects = new Map<
    string,
    { challengeId: string; name: string; amount: number }
  >();
  #active: ActiveChallenge | undefined;
  #lastQuestionId: string | undefined;

  constructor(options: EngineOptions) {
    this.#options = options;
    this.#scheduler = new QuestionScheduler(options.questions, options.store);
    this.#clock = options.clock ?? (() => new Date());
    this.#newId = options.newId ?? (() => crypto.randomUUID());
  }

  /** Whether this game should get questions to show in its own UI. */
  showsChallenges(hello: GameHello): boolean {
    return (this.#options.inGameQuestions ?? true) && hello.capabilities.surface !== undefined;
  }

  get activeChallenge(): ChallengeMessage | undefined {
    return this.#active?.message;
  }

  state(): StateMessage {
    return {
      type: 'state',
      games: [...this.#games.values()].map((g) => ({
        integrationId: g.hello.integration.id,
        gameName: g.hello.game.name,
        effects: [...g.effects],
        showsChallenges: this.showsChallenges(g.hello),
      })),
      xp: this.#options.store.xp,
      streak: this.#options.store.streak,
      pack: {
        id: this.#options.pack.id,
        title: this.#options.pack.title,
        questions: this.#options.questions.length,
      },
    };
  }

  /** Messages a newly connected client needs to catch up. */
  clientConnected(): HubToClient[] {
    return this.#active ? [this.state(), this.#active.message] : [this.state()];
  }

  gameConnected(hello: GameHello): Outbound[] {
    this.#games.set(hello.integration.id, { hello, effects: new Set(hello.capabilities.effects) });
    return [{ to: 'clients', message: this.state() }];
  }

  gameDisconnected(integrationId: string): Outbound[] {
    this.#games.delete(integrationId);
    return [{ to: 'clients', message: this.state() }];
  }

  handleGameEvent(integrationId: string, event: GameEvent): Outbound[] {
    if (this.#seenEvents.includes(event.id)) return [];
    this.#seenEvents.push(event.id);
    if (this.#seenEvents.length > 200) this.#seenEvents.shift();

    const game = this.#games.get(integrationId);
    const out: Outbound[] = [];
    const now = this.#clock();
    this.#dropStale(now);
    for (const mechanic of this.#options.mechanics) {
      mechanic.onEvent(event, {
        now,
        challengeActive: this.#active !== undefined,
        gameEffects: game?.effects ?? new Set(),
        gameConnected: this.#games.size > 0,
        ask: (reason) => {
          if (this.#active) return;
          out.push(...this.#ask(reason, integrationId, now));
        },
      });
    }
    return out;
  }

  /** Time passes: lets time-based mechanics ask questions. The hub calls this every few seconds. */
  tick(): Outbound[] {
    const now = this.#clock();
    const out: Outbound[] = [];
    this.#dropStale(now);
    // Questions from the clock go to the first connected game, so its rewards still apply.
    const integrationId = this.#games.keys().next().value;
    const game = integrationId ? this.#games.get(integrationId) : undefined;
    for (const mechanic of this.#options.mechanics) {
      mechanic.onTick?.({
        now,
        challengeActive: this.#active !== undefined,
        gameEffects: game?.effects ?? new Set(),
        gameConnected: this.#games.size > 0,
        ask: (reason) => {
          if (this.#active) return;
          out.push(...this.#ask(reason, integrationId, now));
        },
      });
    }
    return out;
  }

  /**
   * When a game shows the questions itself, only ask kinds it can draw (a controller cannot type).
   * Undefined = any kind (the overlay shows them all).
   */
  #questionKinds(): ReadonlySet<string> | undefined {
    const surfaces = [...this.#games.values()]
      .filter((g) => this.showsChallenges(g.hello))
      .map((g) => g.hello.capabilities.surface?.questionKinds);
    if (surfaces.length === 0) return undefined;
    return new Set(surfaces.flatMap((kinds) => kinds ?? [...BASIC_KINDS]));
  }

  /** A question nobody answered (window hidden, player away) must not block new ones forever. */
  #dropStale(now: Date) {
    const staleMs = this.#options.staleChallengeMs ?? 60_000;
    if (this.#active && now.getTime() - this.#active.askedAt >= staleMs) {
      this.#active = undefined;
    }
  }

  handleAnswer(message: AnswerMessage): Outbound[] {
    const active = this.#active;
    if (!active || active.message.id !== message.challengeId) return [];
    this.#active = undefined;

    const { question } = active;
    const correct = isCorrect(question, message.answer);
    const now = this.#clock();
    this.#scheduler.record(question.id, correct, now);
    const store = this.#options.store;
    store.recordAnswer?.(question.id, correct, now);
    store.setStreak(correct ? store.streak + 1 : 0);

    const out: Outbound[] = [];
    const rewards: { kind: 'xp' | 'effect'; name: string; amount: number }[] = [];
    if (correct) {
      for (const offer of active.message.offer) {
        if (offer.kind === 'xp') {
          store.addXp(offer.amount);
          rewards.push(offer);
        } else if (
          active.integrationId &&
          this.#games.get(active.integrationId)?.effects.has(offer.name)
        ) {
          const effectId = this.#newId();
          this.#pendingEffects.set(effectId, {
            challengeId: active.message.id,
            name: offer.name,
            amount: offer.amount,
          });
          out.push({
            to: 'game',
            integrationId: active.integrationId,
            message: {
              type: 'effect',
              id: effectId,
              name: offer.name,
              params: { amount: offer.amount },
            },
          });
        }
      }
    }

    out.unshift({
      to: 'clients',
      message: {
        type: 'feedback',
        challengeId: active.message.id,
        correct,
        correctAnswer: correctAnswer(question),
        explanation: question.explanation,
        rewards,
        ...(correct ? {} : learnMoreFor(question, this.#options.lessons ?? [])),
      },
    });
    out.push({ to: 'clients', message: this.state() });
    return out;
  }

  handleDismiss(challengeId: string): Outbound[] {
    if (this.#active?.message.id !== challengeId) return [];
    this.#active = undefined;
    return [{ to: 'clients', message: this.state() }];
  }

  handleEffectResult(result: EffectResult): Outbound[] {
    const pending = this.#pendingEffects.get(result.effectId);
    if (!pending) return [];
    this.#pendingEffects.delete(result.effectId);
    return [
      {
        to: 'clients',
        message: {
          type: 'reward',
          challengeId: pending.challengeId,
          name: pending.name,
          amount: pending.amount,
          status: result.status,
        },
      },
    ];
  }

  #ask(reason: string, integrationId: string | undefined, now: Date): Outbound[] {
    const kinds = this.#questionKinds();
    const question = this.#scheduler.next(now, this.#lastQuestionId, (q) =>
      kinds ? kinds.has(q.type) : true,
    );
    this.#lastQuestionId = question.id;
    const game = integrationId ? this.#games.get(integrationId) : undefined;
    const { rewards } = this.#options;
    const message: ChallengeMessage = {
      type: 'challenge',
      id: this.#newId(),
      reason,
      language: this.#options.pack.language,
      view: toView(question, this.#options.random),
      ...audioField(this.#options.audioUrl?.(question.id)),
      offer: [
        { kind: 'xp', name: 'xp', amount: rewards.xpForCorrect },
        ...rewards.effects
          .filter((e) => game?.effects.has(e.name))
          .map((e) => ({ kind: 'effect' as const, name: e.name, amount: e.amount })),
      ],
    };
    this.#active = { message, question, integrationId, askedAt: now.getTime() };
    return [{ to: 'clients', message }];
  }
}

export class MemoryProgressStore implements ProgressStore {
  xp = 0;
  streak = 0;
  readonly cards = new Map<string, import('ts-fsrs').CardInput>();
  readonly answers = new Map<string, AnswerStats>();
  getCard(id: string) {
    return this.cards.get(id);
  }
  setCard(id: string, card: import('ts-fsrs').Card) {
    this.cards.set(id, card);
  }
  addXp(amount: number) {
    this.xp += amount;
  }
  setStreak(streak: number) {
    this.streak = streak;
  }
  recordAnswer(id: string, correct: boolean, at: Date) {
    this.answers.set(id, addAnswer(this.answers.get(id), correct, at));
  }
}

/** Sections that teach; hooks, activities and summaries are not good "learn more" text. */
const TEACHING_SECTIONS = new Set([
  'explain',
  'example',
  'remember',
  'picture-this',
  'did-you-know',
]);

/** Finds the lesson section that teaches one of the question's facts. */
export function learnMoreFor(
  question: Question,
  lessons: Lesson[],
): { learnMore: { title: string; body: string } } | Record<string, never> {
  const facts = new Set(question.factIds);
  const candidates = lessons.flatMap((lesson) =>
    lesson.sections
      .filter((section) => section.factIds.some((id) => facts.has(id)))
      .map((section) => ({ lesson, section })),
  );
  const best = candidates.find((c) => TEACHING_SECTIONS.has(c.section.kind)) ?? candidates[0];
  if (!best) return {};
  return {
    learnMore: {
      title: best.section.title ?? best.lesson.title,
      body: best.section.body,
    },
  };
}

function audioField(url: string | undefined): { audioUrl: string } | Record<string, never> {
  return url ? { audioUrl: url } : {};
}
