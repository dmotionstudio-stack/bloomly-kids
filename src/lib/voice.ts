/**
 * Voice: text-to-speech with the guide's voice (expo-speech) and
 * speech-to-text (expo-speech-recognition, which uses the Web Speech API on
 * web and the OS recognizer in a development build). In Expo Go the
 * recognizer's native module is missing, so `canListen` is false and the
 * talk button falls back to typing.
 */
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { guide } from '../character/persona';
import type { AgeBand } from '../safety/types';

export interface SpeakOptions {
  band: AgeBand;
  bedtime?: boolean;
  onBoundary?: (charIndex: number) => void;
  onDone?: () => void;
}

export function speak(text: string, o: SpeakOptions): void {
  Speech.stop();
  const v = o.bedtime ? guide.voice.bedtime : o.band === '4-7' ? guide.voice.young : guide.voice.older;
  Speech.speak(text, {
    pitch: v.pitch,
    rate: v.rate,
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
