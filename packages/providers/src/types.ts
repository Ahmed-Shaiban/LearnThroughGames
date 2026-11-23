import type { z } from 'zod';

/** A piece of model input: text, or a binary file such as a PDF page or an image. */
export type Part = { text: string } | { file: { mimeType: string; data: Uint8Array } };

export interface GenerateRequest {
  /** Instructions that frame the task (system prompt). */
  system?: string;
  parts: Part[];
  /** Overrides the provider's default model for this call. */
  model?: string;
  /** Models to try in order, strongest first (overrides `model`). */
  models?: string[];
  temperature?: number;
}

export interface GenerateJsonRequest<T> extends GenerateRequest {
  /** The answer is validated against this schema; invalid answers are retried. */
  schema: z.ZodType<T>;
}

/** A text/vision language model. Adapters (Gemini, Claude, local models…) implement this. */
export interface LlmProvider {
  readonly id: string;
  /** The model that answered the last request, when the provider tries several. */
  readonly lastModel?: string | undefined;
  generateText(req: GenerateRequest): Promise<string>;
  generateJson<T>(req: GenerateJsonRequest<T>): Promise<T>;
}

export interface SpeakOptions {
  voice?: string;
  model?: string;
}

export interface SpeechAudio {
  mimeType: string;
  data: Uint8Array;
  seconds: number;
}

/** Text-to-speech. Adapters (Gemini, a local engine, an Arabic TTS service…) implement this. */
export interface TtsProvider {
  readonly id: string;
  speak(text: string, options?: SpeakOptions): Promise<SpeechAudio>;
}
