import { afterEach, describe, expect, it, vi } from 'vitest';
import { speak } from '../ai/voice.ts';

class FakeAudio {
  static played: string[] = [];
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public src: string) {}
  play() {
    FakeAudio.played.push(this.src);
    setTimeout(() => this.onended?.(), 0);
    return Promise.resolve();
  }
  pause() {}
}

describe('Soundbox voice: Sarvam first, browser fallback', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    FakeAudio.played = [];
  });

  it('plays every Sarvam clip in order when /api/tts returns audio', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ audios: ['QUJD', 'REVG'] }) });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('Audio', FakeAudio);
    const started: string[] = [];
    const provider = await speak('வணக்கம்', 'Tamil', (p) => started.push(p));
    expect(provider).toBe('sarvam');
    expect(started).toEqual(['sarvam']);
    expect(FakeAudio.played).toEqual(['data:audio/wav;base64,QUJD', 'data:audio/wav;base64,REVG']);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/tts');
    expect(body).toEqual({ text: 'வணக்கம்', language: 'Tamil' });
  });

  it('falls back to the browser voice when Sarvam is not configured or fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) }));
    const spoken: string[] = [];
    class Utter {
      lang = '';
      rate = 1;
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public text: string) {}
    }
    vi.stubGlobal('SpeechSynthesisUtterance', Utter);
    vi.stubGlobal('window', {
      speechSynthesis: {
        cancel() {},
        getVoices: () => [],
        speak(u: Utter) {
          spoken.push(u.lang);
          setTimeout(() => u.onend?.(), 0);
        },
      },
    });
    const provider = await speak('hello', 'Tamil');
    expect(provider).toBe('browser');
    expect(spoken).toEqual(['ta-IN']);
  });
});
