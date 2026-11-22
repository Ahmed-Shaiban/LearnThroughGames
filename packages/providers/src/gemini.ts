import { ApiError, GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import type {
  GenerateJsonRequest,
  GenerateRequest,
  LlmProvider,
  Part,
  SpeakOptions,
  SpeechAudio,
  TtsProvider,
} from './types.ts';
import { pcmToWav } from './wav.ts';

export interface GeminiOptions {
  /** One or more API keys. Later keys are used when earlier ones hit a quota or fail. */
  apiKeys: string[];
  model: string;
  /** Text-to-speech model (default: gemini-2.5-flash-preview-tts). */
  ttsModel?: string;
  /** Prebuilt voice name (default: Kore). */
  voice?: string;
  /**
   * Text models to try, in order, when the main one stays overloaded (HTTP 503).
   * Default: gemini-3.5-flash, gemini-3-flash-preview.
   */
  fallbackModels?: string[];
  /** Maximum attempts per request across all keys before giving up. */
  maxAttempts?: number;
  log?: (message: string) => void;
}

const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);

/** Reads GEMINI_API_KEY, GEMINI_API_KEY1, GEMINI_API_KEY2, … from the environment. */
export function geminiKeysFromEnv(env: NodeJS.ProcessEnv = process.env): string[] {
  return Object.keys(env)
    .filter((name) => /^GEMINI_API_KEY\d*$/.test(name))
    .sort()
    .map((name) => env[name]?.trim() ?? '')
    .filter((key) => key.length > 0);
}

export class GeminiProvider implements LlmProvider, TtsProvider {
  readonly id = 'gemini';
  readonly #clients: GoogleGenAI[];
  readonly #model: string;
  readonly #ttsModel: string;
  readonly #voice: string;
  readonly #fallbackModels: string[];
  readonly #maxAttempts: number;
  readonly #log: (message: string) => void;
  #current = 0;

  constructor(options: GeminiOptions) {
    if (options.apiKeys.length === 0) throw new Error('GeminiProvider needs at least one API key');
    this.#clients = options.apiKeys.map(
      (apiKey) => new GoogleGenAI({ apiKey, apiVersion: 'v1beta' }),
    );
    this.#model = options.model;
    this.#ttsModel = options.ttsModel ?? 'gemini-2.5-flash-preview-tts';
    this.#voice = options.voice ?? 'Kore';
    this.#fallbackModels = options.fallbackModels ?? ['gemini-3.5-flash', 'gemini-3-flash-preview'];
    this.#maxAttempts = options.maxAttempts ?? 6;
    this.#log = options.log ?? (() => {});
  }

  async generateText(req: GenerateRequest): Promise<string> {
    return this.#call(req);
  }

  async generateJson<T>(req: GenerateJsonRequest<T>): Promise<T> {
    const jsonSchema = z.toJSONSchema(req.schema, { target: 'draft-2020-12' });
    let lastError: unknown;
    for (let attempt = 1; attempt <= 2; attempt++) {
      const text = await this.#call(req, jsonSchema);
      try {
        return req.schema.parse(JSON.parse(text));
      } catch (error) {
        lastError = error;
        this.#log(`gemini: answer did not match the schema (attempt ${attempt}), retrying`);
      }
    }
    throw new Error(`Gemini returned invalid JSON twice: ${String(lastError)}`);
  }

  /** Reads `text` aloud. The language is detected from the text. Returns a WAV file. */
  async speak(text: string, options: SpeakOptions = {}): Promise<SpeechAudio> {
    const response = await this.#withRetry([options.model ?? this.#ttsModel], (client, model) =>
      client.models.generateContent({
        model,
        // Without a short direction the model sometimes answers a question instead of reading it.
        contents: [{ role: 'user', parts: [{ text: `Say clearly: ${text}` }] }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: options.voice ?? this.#voice } },
          },
        },
      }),
    );
    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const audio = parts.find((p) => p.inlineData?.data)?.inlineData;
    if (!audio?.data) {
      const reason =
        response.promptFeedback?.blockReason ?? response.candidates?.[0]?.finishReason ?? 'unknown';
      throw new Error(`Gemini returned no audio (${reason})`);
    }
    // Gemini sends raw 16-bit PCM, e.g. "audio/L16;codec=pcm;rate=24000".
    const rate = Number(/rate=(\d+)/.exec(audio.mimeType ?? '')?.[1] ?? 24000);
    const pcm = Buffer.from(audio.data, 'base64');
    return { mimeType: 'audio/wav', data: pcmToWav(pcm, rate), seconds: pcm.length / (rate * 2) };
  }

  async #call(req: GenerateRequest, jsonSchema?: unknown): Promise<string> {
    const primary = req.model ?? this.#model;
    const models = [primary, ...this.#fallbackModels.filter((m) => m !== primary)];
    const response = await this.#withRetry(models, (client, model) =>
      client.models.generateContent({
        model,
        contents: [{ role: 'user', parts: req.parts.map(toGeminiPart) }],
        config: {
          ...(req.system ? { systemInstruction: req.system } : {}),
          ...(req.temperature === undefined ? {} : { temperature: req.temperature }),
          ...(jsonSchema
            ? { responseMimeType: 'application/json', responseJsonSchema: jsonSchema }
            : {}),
        },
      }),
    );
    const text = response.text;
    if (!text) {
      throw new Error(
        `Gemini returned no text (finish: ${response.candidates?.[0]?.finishReason})`,
      );
    }
    return text;
  }

  /**
   * Retries busy/limit errors with backoff, moving to the next API key when one is limited,
   * and to the next model when the current one stays overloaded (503 twice in a row).
   */
  async #withRetry<T>(
    models: string[],
    request: (client: GoogleGenAI, model: string) => Promise<T>,
  ): Promise<T> {
    let delayMs = 15_000;
    let modelIndex = 0;
    let overloaded = 0;
    for (let attempt = 1; ; attempt++) {
      const client = this.#clients[this.#current % this.#clients.length] as GoogleGenAI;
      const model = models[modelIndex] as string;
      try {
        return await request(client, model);
      } catch (error) {
        const status = error instanceof ApiError ? error.status : undefined;
        const retryable = status === undefined || RETRYABLE.has(status);
        if (!retryable || attempt >= this.#maxAttempts) throw error;
        if (status === 503 && ++overloaded >= 2 && modelIndex < models.length - 1) {
          modelIndex++;
          overloaded = 0;
          this.#log(`gemini: ${model} is overloaded, switching to ${models[modelIndex]}`);
          continue;
        }
        if (this.#clients.length > 1) this.#current++;
        const wait = status === 429 && this.#current % this.#clients.length !== 0 ? 1_000 : delayMs;
        this.#log(
          `gemini: ${status ?? 'error'} on attempt ${attempt}, retrying in ${Math.round(wait / 1000)}s`,
        );
        await new Promise((resolve) => setTimeout(resolve, wait));
        if (wait === delayMs) delayMs = Math.min(delayMs * 2, 120_000);
      }
    }
  }
}

function toGeminiPart(part: Part) {
  if ('text' in part) return { text: part.text };
  return {
    inlineData: {
      mimeType: part.file.mimeType,
      data: Buffer.from(part.file.data).toString('base64'),
    },
  };
}
