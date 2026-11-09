/**
 * PROTOTYPE: a human-sounding voice from Kokoro-82M running entirely in the
 * browser (no server, no key, no text leaves the device). Web only for now.
 *
 * kokoro-js is a pinned npm dependency. Its prebuilt browser file and the
 * onnxruntime wasm files are copied into public/ (scripts/copy-voice-assets.js)
 * and imported from this same app only when the parent turns the voice on, so
 * no code comes from a CDN and Metro never bundles it. The first use downloads the model weights (~90 MB quantized) from Hugging Face
 * once; the browser then caches them.
 *
 * TODO(production): self-host the model weights too. On phones, use react-native-executorch or onnxruntime-react-native
 * with the ExecuTorch/ONNX builds of Kokoro (needs a development build).
 */
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { chunkText, localModelUrl, MODEL_REPO } from './kokoroVoices';

const LIB_URL = '/kokoro/kokoro.web.js';
const MODEL_ID = MODEL_REPO;

type RawAudio = { toBlob: () => Blob };
type Tts = { generate: (text: string, o: { voice: string; speed?: number }) => Promise<RawAudio> };

export type KokoroStatus = {
  state: 'idle' | 'loading' | 'ready' | 'error';
  progress: number;
  message: string;
  /** 'download' while files are coming in, 'starting' once they're all here and the voice is warming up. */
  phase: 'download' | 'starting';
  /** When the status last changed, used to notice a stalled download. */
  updatedAt: number;
};

/** No progress for this long during the download counts as stalled. */
export const STALL_MS = 45000;

export const kokoroSupported = Platform.OS === 'web';

let status: KokoroStatus = { state: 'idle', progress: 0, message: '', phase: 'download', updatedAt: Date.now() };
let attempt = 0;
let loading: Promise<Tts> | null = null;
let tts: Tts | null = null;
const listeners = new Set<() => void>();

function setStatus(next: Partial<KokoroStatus>) {
  status = { ...status, ...next, updatedAt: Date.now() };
  listeners.forEach((l) => l());
}

export function useKokoroStatus(): KokoroStatus & { stalled: boolean } {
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

/** Start over after an error or a stalled download. */
export function retryKokoro(): Promise<Tts> {
  if (!tts) loading = null;
  return loadKokoro();
}

export const kokoroReady = () => tts !== null;

/**
 * Serve the model files from this app when they are there (public/kokoro-model,
 * see scripts/fetch-voice-model.js), and fall back to Hugging Face when they are
 * not. The dev server answers unknown paths with the home page and a 200, so a
 * local reply only counts if it isn't HTML. Installed before the library loads.
 */
function installModelShim() {
  const g = globalThis as unknown as { fetch: typeof fetch; __bloomModelShim?: boolean };
  if (g.__bloomModelShim) return;
  g.__bloomModelShim = true;
  const original = g.fetch.bind(globalThis);
  g.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const local = localModelUrl(url);
    if (local) {
      try {
        const res = await original(local, init);
        if (res.ok && !(res.headers.get('content-type') ?? '').includes('text/html')) return res;
      } catch {
        /* not available locally: use Hugging Face */
      }
    }
    return original(input, init);
  };
}

/** Download and start the model. Safe to call many times. */
export function loadKokoro(): Promise<Tts> {
  if (!kokoroSupported) return Promise.reject(new Error('Kokoro prototype is web only'));
  if (tts) return Promise.resolve(tts);
  if (loading) return loading;
  const mine = ++attempt;
  setStatus({ state: 'loading', progress: 0, phase: 'download', message: 'Contacting Hugging Face for the voice…' });
  loading = (async () => {
    try {
      installModelShim();
      // A runtime import of our own file, which Metro does not try to bundle.
      const lib = await (new Function('u', 'return import(u)') as (u: string) => Promise<{ KokoroTTS: any; env: { wasmPaths: string } }>)(LIB_URL);
      // Use the wasm files served by this app, not a CDN.
      lib.env.wasmPaths = '/ort/';
      const files = new Map<string, { loaded: number; total: number }>();
      const model: Tts = await lib.KokoroTTS.from_pretrained(MODEL_ID, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (p: { status?: string; file?: string; loaded?: number; total?: number }) => {
          if (mine !== attempt) return;
          if (p.status === 'progress' && p.file && p.total) {
            files.set(p.file, { loaded: p.loaded ?? 0, total: p.total });
            let loaded = 0;
            let total = 0;
            files.forEach((f) => ((loaded += f.loaded), (total += f.total)));
            const finished = total > 0 && loaded >= total * 0.999;
            setStatus(
              finished
                ? { progress: 1, phase: 'starting', message: 'Download finished. Starting the voice (this can take up to 30 seconds)…' }
                : { progress: total ? loaded / total : 0, phase: 'download', message: `Downloading the voice (${Math.round(loaded / 1e6)} of ${Math.round(total / 1e6)} MB). The first time takes a minute or two; keep this tab open.` },
            );
          }
        },
      });
      tts = model;
      setStatus({ state: 'ready', progress: 1, phase: 'starting', message: 'Human voice ready' });
      return model;
    } catch (e) {
      if (mine === attempt) loading = null;
      console.warn('Human voice failed to load', e);
      if (mine === attempt) setStatus({ state: 'error', message: `Couldn’t load the human voice: ${(e as Error)?.message ?? String(e)}` });
      throw e;
    }
  })();
  return loading;
}

let token = 0;
let current: HTMLAudioElement | null = null;

export function stopKokoro(): void {
  token++;
  if (current) {
    current.pause();
    current.onended = null;
    current = null;
  }
}

function play(blob: Blob, mine: number, pitch = 1): Promise<void> {
  return new Promise((resolve) => {
    if (mine !== token) return resolve();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    if (pitch !== 1) {
      const a = audio as HTMLAudioElement & { webkitPreservesPitch?: boolean; mozPreservesPitch?: boolean };
      a.preservesPitch = false;
      a.webkitPreservesPitch = false;
      a.mozPreservesPitch = false;
      a.playbackRate = pitch;
    }
    current = audio;
    const done = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    audio.onended = done;
    audio.onerror = done;
    audio.play().catch(done);
  });
}

/**
 * Speak with Kokoro. Resolves when finished (or interrupted). The model must
 * be ready; call loadKokoro() first. Generates the next sentence while the
 * current one plays, so there is little gap.
 */
export async function speakKokoro(text: string, voice: string, speed = 1, onDone?: () => void, pitch = 1): Promise<void> {
  const model = await loadKokoro();
  stopKokoro();
  const mine = token;
  const chunks = chunkText(text);
  // Pitch is lifted by playing faster with pitch preservation off; generating
  // slower by the same amount keeps the final speaking speed unchanged.
  speed = speed / pitch;
  try {
    let next: Promise<RawAudio> | null = chunks.length ? model.generate(chunks[0], { voice, speed }) : null;
    for (let i = 0; i < chunks.length; i++) {
      const audio = await next!;
      if (mine !== token) return;
      next = i + 1 < chunks.length ? model.generate(chunks[i + 1], { voice, speed }) : null;
      await play(audio.toBlob(), mine, pitch);
      if (mine !== token) return;
    }
    onDone?.();
  } catch (e) {
    if (mine === token) throw e;
  }
}
