/**
 * Voice: text-to-speech with the guide's voice (expo-speech) and
 * speech-to-text (expo-speech-recognition, which uses the Web Speech API on
 * web and the OS recognizer in a development build). In Expo Go the
 * recognizer's native module is missing, so `canListen` is false and the
 * talk button falls back to typing.
 */
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { guide, type VoiceStyle } from '../character/persona';
import { DEFAULT_CLOUD_VOICE } from './azureVoice';
import { kokoroReady, kokoroSupported, loadKokoro, speakKokoro, stopKokoro } from './kokoroWeb';
import { DEFAULT_KOKORO_VOICE, youngerPitch } from './kokoroVoices';
import { cloudVoiceAvailable, speakStudio, stopCloudVoice } from './cloudVoice';
import { pickVoice, rankVoices, type RankedVoice, type SystemVoice } from './voicePick';
import type { AgeBand } from '../safety/types';

export interface SpeakOptions {
  band: AgeBand;
  bedtime?: boolean;
  onBoundary?: (charIndex: number) => void;
  onDone?: () => void;
}

let currentStyle: VoiceStyle = guide.voice.defaultStyle;
/** A specific system voice the parent picked, or null for "best for the style". */
let currentVoiceId: string | null = null;
let voices: SystemVoice[] = [];
const listeners = new Set<() => void>();

/** Called by the app state whenever the parent changes the voice. */
/** studio: null = studio voice off, 'auto' = default for the style, or a specific studio voice id. */
let studio: string | null = null;

/** human: null = off, 'auto' = default Kokoro voice for the style, or a specific Kokoro voice id (web prototype). */
let human: string | null = null;
/** 0 = natural, 1 = a bit younger, 2 = young kid (gentle pitch lift). */
let younger = 0;

export function setYoungerVoice(level: number): void {
  younger = level;
}

export function setVoiceStyle(style: VoiceStyle, voiceId: string | null = null, studioVoice: string | null = null, humanVoice: string | null = null): void {
  currentStyle = style;
  currentVoiceId = voiceId;
  studio = studioVoice;
  human = humanVoice;
}

async function loadVoices(): Promise<void> {
  try {
    // Browsers load voices lazily, so keep asking until some arrive.
    const list = await Speech.getAvailableVoicesAsync();
    if (list.length && list.length !== voices.length) {
      voices = list.map((x) => ({ identifier: x.identifier, name: x.name, language: x.language, quality: String(x.quality) }));
      listeners.forEach((l) => l());
    }
  } catch {
    /* fall back to the system default voice */
  }
}
loadVoices();

/** All English voices on this device, most natural first. Updates when the browser finishes loading voices. */
export function useVoices(): RankedVoice[] {
  const [list, setList] = useState<RankedVoice[]>(() => rankVoices(voices));
  useEffect(() => {
    const update = () => setList(rankVoices(voices));
    listeners.add(update);
    loadVoices();
    const retry = setTimeout(loadVoices, 800);
    return () => {
      listeners.delete(update);
      clearTimeout(retry);
    };
  }, []);
  return list;
}

function voiceFor(style: VoiceStyle, voiceId: string | null): string | undefined {
  if (!voices.length) {
    loadVoices();
    return voiceId ?? undefined;
  }
  if (voiceId && voices.some((x) => x.identifier === voiceId)) return voiceId;
  return pickVoice(voices, style)?.identifier;
}

/** The pitch, rate and system voice for a style, age band and bedtime. */
export function voiceSettings(style: VoiceStyle, band: AgeBand, bedtime = false, voiceId: string | null = null) {
  const s = guide.voice.styles[style];
  const bandRate = band === '4-7' ? guide.voice.bandRate.young : guide.voice.bandRate.older;
  return {
    pitch: bedtime ? Math.max(0.9, s.pitch - guide.voice.bedtime.pitchDrop) : s.pitch,
    rate: (bedtime ? guide.voice.bedtime.rate : s.rate) * bandRate,
    voice: voiceFor(style, voiceId),
  };
}

export function speak(text: string, o: SpeakOptions & { style?: VoiceStyle; voiceId?: string | null; studioVoice?: string | null; humanVoice?: string | null; pitchLevel?: number }): void {
  Speech.stop();
  stopCloudVoice();
  stopKokoro();
  const wanted = o.studioVoice !== undefined ? o.studioVoice : studio;
  if (wanted) {
    const style = o.style ?? currentStyle;
    const id = wanted === 'auto' ? DEFAULT_CLOUD_VOICE[style] : wanted;
    const rate = (o.bedtime ? guide.voice.bedtime.rate : 1) * (o.band === '4-7' ? guide.voice.bandRate.young : guide.voice.bandRate.older);
    cloudVoiceAvailable()
      .then((ok) => (ok ? speakStudio(text, id, rate, o.onDone) : Promise.reject(new Error('studio voice unavailable'))))
      // Not signed in, offline or the service is down: use the device voice instead.
      .catch(() => humanOrDevice(text, o));
    return;
  }
  humanOrDevice(text, o);
}

/** The Kokoro human voice when it is chosen and ready; otherwise the device voice (and Kokoro starts loading). */
function humanOrDevice(text: string, o: SpeakOptions & { style?: VoiceStyle; voiceId?: string | null; humanVoice?: string | null; pitchLevel?: number }): void {
  const wanted = o.humanVoice !== undefined ? o.humanVoice : human;
  if (wanted && kokoroSupported) {
    const style = o.style ?? currentStyle;
    const id = wanted === 'auto' ? DEFAULT_KOKORO_VOICE[style] : wanted;
    if (kokoroReady()) {
      const speed = (o.bedtime ? 0.85 : 1) * (o.band === '4-7' ? 0.92 : 1);
      speakKokoro(text, id, speed, o.onDone, youngerPitch(o.pitchLevel ?? younger)).catch(() => deviceSpeak(text, o));
      return;
    }
    // Not downloaded yet: speak now with the device voice and get the model ready for next time.
    loadKokoro().catch(() => {});
  }
  deviceSpeak(text, o);
}

function deviceSpeak(text: string, o: SpeakOptions & { style?: VoiceStyle; voiceId?: string | null; pitchLevel?: number }): void {
  Speech.stop();
  const v = voiceSettings(o.style ?? currentStyle, o.band, o.bedtime, o.voiceId !== undefined ? o.voiceId : currentVoiceId);
  Speech.speak(text, {
    pitch: Math.min(2, v.pitch * youngerPitch(o.pitchLevel ?? younger)),
    rate: v.rate,
    voice: v.voice,
    language: 'en-US',
    onBoundary: o.onBoundary
      ? (e: unknown) => {
          const idx = (e as { charIndex?: number })?.charIndex;
          if (typeof idx === 'number') o.onBoundary?.(idx);
        }
      : undefined,
    onDone: o.onDone,
    onStopped: o.onDone,
    onError: o.onDone,
  });
}

export function stopSpeaking(): void {
  Speech.stop();
  stopCloudVoice();
  stopKokoro();
}

/** Rate used for the read-along timer fallback, in words per minute. */
export function wordsPerMinute(band: AgeBand, bedtime = false): number {
  if (bedtime) return 95;
  return band === '4-7' ? 120 : 150;
}

type RecognitionModule = {
  start: (o: Record<string, unknown>) => void;
  stop: () => void;
  abort: () => void;
  requestPermissionsAsync: () => Promise<{ granted: boolean }>;
  isRecognitionAvailable: () => boolean;
  addListener: (event: string, cb: (e: any) => void) => { remove: () => void };
};

let recognition: RecognitionModule | null = null;
try {
  // Lazy so Expo Go (no native module) still runs; typing is the fallback.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  recognition = require('expo-speech-recognition').ExpoSpeechRecognitionModule as RecognitionModule;
  if (!recognition?.isRecognitionAvailable?.()) recognition = null;
} catch {
  recognition = null;
}

export const canListen = recognition !== null;

/** Hold-to-talk: returns live transcript and start/stop controls. */
export function useListen(onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState('');
  const finalRef = useRef('');
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;

  useEffect(() => {
    if (!recognition) return;
    const subs = [
      recognition.addListener('result', (e: { results?: { transcript: string }[]; isFinal?: boolean }) => {
        const t = e.results?.[0]?.transcript ?? '';
        setPartial(t);
        if (e.isFinal) finalRef.current = t;
      }),
      recognition.addListener('end', () => {
        setListening(false);
        const t = finalRef.current.trim();
        finalRef.current = '';
        setPartial('');
        if (t) onFinalRef.current(t);
      }),
      recognition.addListener('error', () => {
        setListening(false);
        setPartial('');
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  const start = useCallback(async () => {
    if (!recognition) return;
    stopSpeaking();
    const perm = await recognition.requestPermissionsAsync();
    if (!perm.granted) return;
    finalRef.current = '';
    setListening(true);
    recognition.start({ lang: 'en-US', interimResults: true, continuous: false });
  }, []);

  const stop = useCallback(() => {
    recognition?.stop();
  }, []);

  return { listening, partial, start, stop, available: canListen };
}
