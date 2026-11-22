import { describe, expect, it } from 'vitest';
import { SawtakProvider, withPauses } from './sawtak.ts';

function fakeFetch(responses: Response[], seen: RequestInit[] = []): typeof fetch {
  return (async (_url: string | URL | Request, init?: RequestInit) => {
    seen.push(init ?? {});
    const next = responses.shift();
    if (!next) throw new Error('no more fake responses');
    return next;
  }) as typeof fetch;
}

describe('withPauses', () => {
  it('turns a blank line into a long pause and a line break into a short one', () => {
    const text = ['سؤال؟', '', 'واحد: أ.', 'اثنان: ب.'].join('\n');
    expect(withPauses(text)).toBe('سؤال؟ [pause] واحد: أ. [short pause] اثنان: ب.');
  });
});

describe('SawtakProvider', () => {
  it('asks for raw PCM with the voice and wraps it in a WAV file', async () => {
    const seen: RequestInit[] = [];
    const pcm = new Uint8Array(48_000); // 1 second at 24 kHz, 16-bit (the server says 24 kHz)
    const provider = new SawtakProvider({
      apiKey: 'k',
      voice: 'v1',
      fetch: fakeFetch([new Response(pcm, { headers: { 'x-sample-rate': '24000' } })], seen),
    });
    const audio = await provider.speak('مرحباً');
    expect(audio.seconds).toBe(1);
    expect(String.fromCharCode(...audio.data.slice(0, 4))).toBe('RIFF');
    const body = JSON.parse(String(seen[0]?.body));
    expect(body).toMatchObject({ voice: 'v1', input: 'مرحباً', response_format: 'pcm' });
    const headers = (seen[0]?.headers ?? {}) as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer k');
  });

  it('waits and retries when rate limited', async () => {
    const provider = new SawtakProvider({
      apiKey: 'k',
      voice: 'v1',
      fetch: fakeFetch([
        new Response('', { status: 429, headers: { 'retry-after': '0' } }),
        new Response(new Uint8Array(480)),
      ]),
    });
    expect((await provider.speak('نص')).seconds).toBeCloseTo(0.005, 4); // 480 bytes at 48 kHz
  });

  it('reports errors with the request id', async () => {
    const provider = new SawtakProvider({
      apiKey: 'k',
      voice: 'v1',
      fetch: fakeFetch([
        new Response('{"error":{"code":"insufficient_balance"}}', {
          status: 402,
          headers: { 'x-request-id': 'req-9' },
        }),
      ]),
    });
    await expect(provider.speak('نص')).rejects.toThrow(/402.*req-9.*insufficient_balance/);
  });
});
