import type { GameEvent } from '@game-learning/protocol';

/**
 * A mechanic (game mode) decides WHEN to challenge the player, based on game events.
 * New modes ("boss prep", "study raid", …) implement this interface; the engine does the rest.
 */
export interface Mechanic {
  readonly id: string;
  onEvent(event: GameEvent, ctx: MechanicContext): void;
  /** Called every few seconds (see Engine.tick), for time-based modes. */
  onTick?(ctx: MechanicContext): void;
}

export interface MechanicContext {
  now: Date;
  /** True while a question is on screen; most mechanics should not stack questions. */
  challengeActive: boolean;
  /** Effects the connected game can apply (from its "hello"). */
  gameEffects: ReadonlySet<string>;
  /** Whether any game is connected. */
  gameConnected: boolean;
  /** Ask the next question. `reason` is shown to the player (usually the event name). */
  ask(reason: string): void;
}

export interface DeathRecoveryOptions {
  /** Minimum time between two questions, so frequent deaths do not flood the player. */
  cooldownMs: number;
}

/** After the player dies, offer a question; a right answer earns a reward. */
export class DeathRecovery implements Mechanic {
  readonly id = 'death-recovery';
  readonly #options: DeathRecoveryOptions;
  #lastAsked = Number.NEGATIVE_INFINITY;

  constructor(options: Partial<DeathRecoveryOptions> = {}) {
    this.#options = { cooldownMs: options.cooldownMs ?? 30_000 };
  }

  onEvent(event: GameEvent, ctx: MechanicContext): void {
    if (event.name !== 'player.died' || ctx.challengeActive) return;
    if (ctx.now.getTime() - this.#lastAsked < this.#options.cooldownMs) return;
    this.#lastAsked = ctx.now.getTime();
    ctx.ask(event.name);
  }
}

export interface EventQuestionsOptions {
  /** Mechanic id, e.g. "bench-review". */
  id: string;
  /** Events that trigger a question, e.g. ["player.rested"]. */
  events: string[];
  /** Minimum time between two questions from this trigger. */
  cooldownMs: number;
}

/** Ask a question when one of the given events happens (a bench rest, a new area, a boss). */
export class EventQuestions implements Mechanic {
  readonly id: string;
  readonly #options: EventQuestionsOptions;
  #lastAsked = Number.NEGATIVE_INFINITY;

  constructor(options: EventQuestionsOptions) {
    this.id = options.id;
    this.#options = options;
  }

  onEvent(event: GameEvent, ctx: MechanicContext): void {
    if (!this.#options.events.includes(event.name) || ctx.challengeActive) return;
    if (ctx.now.getTime() - this.#lastAsked < this.#options.cooldownMs) return;
    this.#lastAsked = ctx.now.getTime();
    ctx.ask(event.name);
  }
}

/** Ask a question every few minutes while a game is connected (good players rarely die). */
export class TimedQuestions implements Mechanic {
  readonly id = 'timed';
  readonly #everyMs: number;
  #lastAsked: number | undefined;

  constructor(options: { everyMs: number }) {
    this.#everyMs = options.everyMs;
  }

  onEvent(_event: GameEvent, ctx: MechanicContext): void {
    // The timer starts with the game's first event (or the first tick with a game).
    this.#lastAsked ??= ctx.now.getTime();
  }

  onTick(ctx: MechanicContext): void {
    if (!ctx.gameConnected) {
      this.#lastAsked = undefined; // start counting again when the game comes back
      return;
    }
    const now = ctx.now.getTime();
    this.#lastAsked ??= now;
    if (ctx.challengeActive || now - this.#lastAsked < this.#everyMs) return;
    this.#lastAsked = now;
    ctx.ask('timer');
  }
}
