/**
 * Human voice on phones: Kokoro running on the device with
 * react-native-executorch, played through react-native-audio-api. Offline and
 * private once the model (a few hundred MB) is downloaded.
 *
 * REQUIRES a development build (not Expo Go): the New Architecture, iOS 17+ or
 * Android 13+, and the babel plugin `react-native-worklets/plugin`. See the
 * README. Both libraries are loaded lazily inside try/catch, so the app still
 * runs and falls back to the device voice where the native modules are missing.
 *
 * UNTESTED ON A DEVICE: written against the libraries' type definitions only.
 */
import { useEffect, useState } from 'react';
import type { KokoroStatus } from './kokoroWeb';

export const nativeSupported = true;

const STALL_MS = 45000;

type Chunk = {
  audio: Float32Array;
  sampleRate: number;
  duration: number;
  chunkIndex: number;
  totalChunks: number;
  words: readonly { text: string; offset: number; start: number; end: number }[];
};
type Engine = {
  synthesize: (text: string, o: { voice: string; speed?: number }) => AsyncGenerator<Chunk>;
  synthesizeStop: () => void;
};

let status: KokoroStatus = { state: 'idle', progress: 0, message: '', phase: 'download', updatedAt: Date.now() };
let engine: Engine | null = null;
let loading: Promise<void> | null = null;
let attempt = 0;
const listeners = new Set<() => void>();

function setStatus(next: Partial<KokoroStatus>) {
  status = { ...status, ...next, updatedAt: Date.now() };
  listeners.forEach((l) => l());
}

export function useNativeStatus(): KokoroStatus & { stalled: boolean } {
  const [s, setS] = useState(status);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const update = () => setS(status);
    listeners.add(update);
    update();
    const tick = setInterval(() => setNow(Date.now()), 5000);
    return () => {
      listeners.delete(update);
      clearInterval(tick);
    };
  }, []);
  return { ...s, stalled: s.state === 'loading' && s.phase === 'download' && now - s.updatedAt > STALL_MS };
}

export const nativeReady = () => engine !== null;

/** Download (first time only) and start the on-device voice. Safe to call many times. */
export function loadNative(): Promise<void> {
  if (engine) return Promise.resolve();
  if (loading) return loading;
  const mine = ++attempt;
  setStatus({ state: 'loading', progress: 0, phase: 'download', message: 'Getting Bloom’s human voice ready…' });
  loading = (async () => {
    try {
      // Lazy, so a build without the native modules fails here (and falls back) instead of at startup.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const rne = require('react-native-executorch') as typeof import('react-native-executorch');
      const config = rne.models.textToSpeech.KOKORO.EN_US.DEFAULT;
      const resolved = await rne.download(config, {
        onProgress: (p) => {
          if (mine !== attempt) return;
          setStatus({
            progress: p,
            phase: 'download',
            message: `Downloading the voice (${Math.round(p * 100)}%). The first time takes a few minutes; keep the app open.`,
          });
        },
      });
      if (mine === attempt) setStatus({ progress: 1, phase: 'starting', message: 'Download finished. Starting the voice…' });
      engine = (await rne.createKokoroTextToSpeech(resolved)) as unknown as Engine;
      setStatus({ state: 'ready', progress: 1, phase: 'starting', message: 'Human voice ready' });
    } catch (e) {
      if (mine === attempt) loading = null;
      console.warn('Phone human voice failed to load', e);
      if (mine === attempt) setStatus({ state: 'error', message: `Couldn’t load the human voice: ${(e as Error)?.message ?? String(e)}` });
      throw e;
    }
  })();
  return loading;
}

export function retryNative(): Promise<void> {
  if (!engine) loading = null;
  return loadNative();
}

type AudioApi = typeof import('react-native-audio-api');
let ctx: InstanceType<AudioApi['AudioContext']> | null = null;
let token = 0;
let sources: { stop: () => void }[] = [];
let timers: ReturnType<typeof setTimeout>[] = [];

export function stopNative(): void {
  token++;
  try {
    engine?.synthesizeStop();
  } catch {
    /* nothing running */
  }
  timers.forEach(clearTimeout);
  timers = [];
  for (const s of sources) {
    try {
      s.stop();
    } catch {
      /* already stopped */
    }
  }
  sources = [];
}

/**
 * Speak with the on-device Kokoro voice. Audio chunks are scheduled back to back
 * as they are produced. `pitch` above 1 plays faster with a higher pitch, so
 * synthesis is slowed by the same factor to keep the speaking speed. Each word
 * is reported through `onBoundary` (its character offset) at the moment it is
 * spoken, which gives exact read-along highlighting.
 */
export async function speakNative(
  text: string,
  voice: string,
  speed = 1,
  onDone?: () => void,
  pitch = 1,
  onBoundary?: (charIndex: number) => void,
): Promise<void> {
  await loadNative();
  stopNative();
  const mine = token;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const audioApi = require('react-native-audio-api') as AudioApi;
  ctx = ctx ?? new audioApi.AudioContext({ sampleRate: 24000 });
  const context = ctx;
  let cursor = context.currentTime + 0.05; // when the next chunk should start
  let elapsed = 0; // seconds of speech in the chunks before this one (word times count from the first chunk)
  try {
    for await (const chunk of engine!.synthesize(text, { voice, speed: speed / pitch })) {
      if (mine !== token) return;
      const buffer = context.createBuffer(1, chunk.audio.length, chunk.sampleRate);
      buffer.copyToChannel(chunk.audio as Float32Array<ArrayBuffer>, 0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = pitch;
      source.connect(context.destination);
      // If synthesis was slower than playback there is a gap; start now instead of in the past.
      const startAt = Math.max(cursor, context.currentTime);
      source.start(startAt);
      sources.push(source);
      if (onBoundary) {
        for (const w of chunk.words) {
          const seconds = startAt - context.currentTime + Math.max(0, w.start - elapsed) / pitch;
          timers.push(setTimeout(() => mine === token && onBoundary(w.offset), Math.max(0, seconds) * 1000));
        }
      }
      elapsed += chunk.duration;
      cursor = startAt + chunk.duration / pitch;
    }
    if (mine !== token) return;
    const wait = Math.max(0, cursor - context.currentTime) * 1000;
    timers.push(setTimeout(() => mine === token && onDone?.(), wait + 50));
  } catch (e) {
    if (mine === token) throw e;
  }
}
