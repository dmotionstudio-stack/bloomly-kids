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
import { pickVoice, type SystemVoice } from './voicePick';
import type { AgeBand } from '../safety/types';

export interface SpeakOptions {
  band: AgeBand;
  bedtime?: boolean;
  onBoundary?: (charIndex: number) => void;
  onDone?: () => void;
}

let currentStyle: VoiceStyle = guide.voice.defaultStyle;
let voices: SystemVoice[] = [];
const chosen: Partial<Record<VoiceStyle, string | null>> = {};

/** Called by the app state whenever the parent changes the voice. */
export function setVoiceStyle(style: VoiceStyle): void {
  currentStyle = style;
}

async function loadVoices(): Promise<void> {
  try {
    // Browsers load voices lazily, so keep asking until some arrive.
    const list = await Speech.getAvailableVoicesAsync();
    if (list.length) {
      voices = list.map((x) => ({ identifier: x.identifier, name: x.name, language: x.language, quality: String(x.quality) }));
      for (const k of Object.keys(chosen) as VoiceStyle[]) delete chosen[k];
    }
  } catch {
    /* fall back to the system default voice */
  }
}
loadVoices();

function voiceFor(style: VoiceStyle): string | undefined {
  if (!voices.length) {
    loadVoices();
    return undefined;
  }
  if (!(style in chosen)) chosen[style] = pickVoice(voices, guide.voice.styles[style], style === 'boy')?.identifier ?? null;
  return chosen[style] ?? undefined;
}

/** The pitch, rate and system voice for a style, age band and bedtime. */
export function voiceSettings(style: VoiceStyle, band: AgeBand, bedtime = false) {
  const s = guide.voice.styles[style];
  const bandRate = band === '4-7' ? guide.voice.bandRate.young : guide.voice.bandRate.older;
  return {
    pitch: bedtime ? Math.max(0.8, s.pitch - guide.voice.bedtime.pitchDrop) : s.pitch,
    rate: (bedtime ? guide.voice.bedtime.rate : s.rate) * bandRate,
    voice: voiceFor(style),
  };
}

export function speak(text: string, o: SpeakOptions & { style?: VoiceStyle }): void {
  Speech.stop();
  const v = voiceSettings(o.style ?? currentStyle, o.band, o.bedtime);
  Speech.speak(text, {
    pitch: v.pitch,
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
