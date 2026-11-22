import type { SpeakOptions, SpeechAudio, TtsProvider } from './types.ts';
import { pcmToWav } from './wav.ts';

export interface SawtakOptions {
  apiKey: string;
  /** Voice ID from the Sawtak Arabi catalog (GET /v1/voices). */
  voice: string;
  /** Add Arabic diacritics before speaking, in the voice's dialect (default true: clearer for learners). */
  enhancePronunciation?: boolean;
  /** Audio sample rate in Hz (default 48 000: clearer than 24 000). */
  sampleRate?: number;
  /** Model guidance strength, 0–10 (service default 2). Higher follows the text more strictly. */
  cfgValue?: number;
  /** Sampling randomness, 0–2 (service default 1). Lower is steadier, higher more expressive. */
  temperature?: number;
  baseUrl?: string;
  log?: (message: string) => void;
  /** For tests. */
  fetch?: typeof fetch;
}

const SAMPLE_RATE = 48_000;

/**
 * Sawtak Arabi text-to-speech (https://sawtakarabi.ai/docs), an Arabic-first speech model with
 * dialect voices. We ask for raw PCM and wrap it in our own WAV header, which avoids the
 * "unknown length" header of streamed WAV files.
 */
export class SawtakProvider implements TtsProvider {
  readonly id = 'sawtak';
  readonly #options: SawtakOptions;
  readonly #fetch: typeof fetch;

  constructor(options: SawtakOptions) {
    if (!options.apiKey) throw new Error('SawtakProvider needs an API key (SAWTAK_API_KEY)');
    if (!options.voice) throw new Error('SawtakProvider needs a voice ID (SAWTAK_VOICE)');
    this.#options = options;
    this.#fetch = options.fetch ?? fetch;
  }

  async speak(text: string, options: SpeakOptions = {}): Promise<SpeechAudio> {
    const url = `${this.#options.baseUrl ?? 'https://api.sawtakarabi.ai/v1'}/audio/speech`;
    const body = JSON.stringify({
      model: options.model ?? 'arabic-tts-1',
      voice: options.voice ?? this.#options.voice,
      input: withPauses(text),
      response_format: 'pcm',
      sample_rate: this.#options.sampleRate ?? SAMPLE_RATE,
      ...(this.#options.cfgValue === undefined ? {} : { cfg_value: this.#options.cfgValue }),
      ...(this.#options.temperature === undefined
        ? {}
        : { temperature: this.#options.temperature }),
      enhance_pronunciation: this.#options.enhancePronunciation ?? true,
    });
    for (let attempt = 1; ; attempt++) {
      const response = await this.#fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.#options.apiKey}`,
          'Content-Type': 'application/json',
        },
        body,
      });
      if (response.status === 429 && attempt < 4) {
        // The service tells us how long to wait.
        const seconds = Number(response.headers.get('retry-after') ?? 5);
        this.#options.log?.(`sawtak: rate limited, waiting ${seconds}s`);
        await new Promise((resolve) => setTimeout(resolve, (seconds + Math.random()) * 1000));
        continue;
      }
      const requestId = response.headers.get('x-request-id') ?? 'unknown';
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        throw new Error(
          `Sawtak Arabi error ${response.status} (request ${requestId}): ${detail.slice(0, 300)}`,
        );
      }
      const pcm = new Uint8Array(await response.arrayBuffer());
      if (pcm.length === 0)
        throw new Error(`Sawtak Arabi returned no audio (request ${requestId})`);
      const rate = Number(
        response.headers.get('x-sample-rate') ?? this.#options.sampleRate ?? SAMPLE_RATE,
      );
      return { mimeType: 'audio/wav', data: pcmToWav(pcm, rate), seconds: pcm.length / (rate * 2) };
    }
  }
}

/**
 * Turns line breaks into Sawtak pause tags: a blank line becomes a longer pause, a single line
 * break a short one. This gives the listener time between the question and each choice.
 */
export function withPauses(text: string): string {
  return text
    .trim()
    .replace(/\n\s*\n/g, ' [pause] ')
    .replace(/\n/g, ' [short pause] ')
    .replace(/\s+/g, ' ');
}
