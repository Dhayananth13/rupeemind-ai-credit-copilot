import type { MerchantLanguage } from '../types.ts';
import { LANGUAGE_BCP47 } from '../utils/format.ts';

/**
 * Soundbox voice. Primary: Sarvam AI Bulbul text-to-speech through the server
 * (/api/tts, key kept on the server). Fallback: the browser's built-in voice, so the
 * demo never goes silent if Sarvam is down or no key is configured.
 */
export type VoiceProvider = 'sarvam' | 'browser' | 'none';

let current: { audio: HTMLAudioElement | null; cancelled: boolean } | null = null;

export function stopVoice(): void {
  if (current) {
    current.cancelled = true;
    try {
      current.audio?.pause();
    } catch {
      /* ignore */
    }
    current = null;
  }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}

async function fetchSarvam(text: string, language: MerchantLanguage): Promise<string[] | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { audios?: string[] };
    return Array.isArray(data.audios) && data.audios.length > 0 ? data.audios : null;
  } catch {
    return null;
  }
}

function playClips(clips: string[], session: { audio: HTMLAudioElement | null; cancelled: boolean }): Promise<void> {
  return new Promise((resolve) => {
    let i = 0;
    const next = () => {
      if (session.cancelled || i >= clips.length) return resolve();
      const audio = new Audio(`data:audio/wav;base64,${clips[i++]}`);
      session.audio = audio;
      audio.onended = next;
      audio.onerror = () => resolve();
      audio.play().catch(() => resolve());
    };
    next();
  });
}

function speakWithBrowser(text: string, language: MerchantLanguage): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return resolve(false);
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const locale = LANGUAGE_BCP47[language] || 'en-IN';
      utter.lang = locale;
      utter.rate = 0.94;
      const match = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(locale.slice(0, 2).toLowerCase()));
      if (match) utter.voice = match;
      utter.onend = () => resolve(true);
      utter.onerror = () => resolve(false);
      synth.speak(utter);
    } catch {
      resolve(false);
    }
  });
}

/**
 * Speaks the text and resolves when playback ends.
 * onStart reports which voice is actually used.
 */
export async function speak(
  text: string,
  language: MerchantLanguage,
  onStart?: (provider: VoiceProvider) => void
): Promise<VoiceProvider> {
  stopVoice();
  const session = { audio: null as HTMLAudioElement | null, cancelled: false };
  current = session;

  const clips = await fetchSarvam(text, language);
  if (session.cancelled) return 'none';
  if (clips) {
    onStart?.('sarvam');
    await playClips(clips, session);
    if (current === session) current = null;
    return 'sarvam';
  }
  onStart?.('browser');
  const ok = await speakWithBrowser(text, language);
  if (current === session) current = null;
  return ok ? 'browser' : 'none';
}
