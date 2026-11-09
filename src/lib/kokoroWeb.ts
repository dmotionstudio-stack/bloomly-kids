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
import { chunkText } from './kokoroVoices';

const LIB_URL = '/kokoro/kokoro.web.js';
const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

type RawAudio = { toBlob: () => Blob };
type Tts = { generate: (text: string, o: { voice: string; speed?: number }) => Promise<RawAudio> };

export type KokoroStatus = { state: 'idle' | 'loading' | 'ready' | 'error'; progress: number; message: string };

export const kokoroSupported = Platform.OS === 'web';

let status: KokoroStatus = { state: 'idle', progress: 0, message: '' };
let loading: Promise<Tts> | null = null;
let tts: Tts | null = null;
const listeners = new Set<() => void>();

function setStatus(next: Partial<KokoroStatus>) {
  status = { ...status, ...next };
  listeners.forEach((l) => l());
}

export function useKokoroStatus(): KokoroStatus {
  const [s, setS] = useState(status);
  useEffect(() => {
    const update = () => setS(status);
    listeners.add(update);
    update();
    return () => {
      listeners.delete(update);
    };
  }, []);
  return s;
}

export const kokoroReady = () => tts !== null;

/** Download and start the model. Safe to call many times. */
export function loadKokoro(): Promise<Tts> {
  if (!kokoroSupported) return Promise.reject(new Error('Kokoro prototype is web only'));
  if (tts) return Promise.resolve(tts);
  if (loading) return loading;
  setStatus({ state: 'loading', progress: 0, message: 'Getting Bloom’s human voice ready…' });
  loading = (async () => {
    try {
      // A runtime import of our own file, which Metro does not try to bundle.
      const lib = await (new Function('u', 'return import(u)') as (u: string) => Promise<{ KokoroTTS: any; env: { wasmPaths: string } }>)(LIB_URL);
      // Use the wasm files served by this app, not a CDN.
      lib.env.wasmPaths = '/ort/';
      const files = new Map<string, { loaded: number; total: number }>();
      const model: Tts = await lib.KokoroTTS.from_pretrained(MODEL_ID, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (p: { status?: string; file?: string; loaded?: number; total?: number }) => {
          if (p.status === 'progress' && p.file && p.total) {
            files.set(p.file, { loaded: p.loaded ?? 0, total: p.total });
            let loaded = 0;
            let total = 0;
            files.forEach((f) => ((loaded += f.loaded), (total += f.total)));
            setStatus({ progress: total ? loaded / total : 0, message: `Downloading the voice (${Math.round(loaded / 1e6)} of ${Math.round(total / 1e6)} MB)…` });
          }
        },
      });
      tts = model;
      setStatus({ state: 'ready', progress: 1, message: 'Human voice ready' });
      return model;
    } catch (e) {
      loading = null;
      console.warn('Human voice failed to load', e);
      setStatus({ state: 'error', message: `Couldn’t load the human voice: ${(e as Error)?.message ?? String(e)}` });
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

function play(blob: Blob, mine: number): Promise<void> {
  return new Promise((resolve) => {
    if (mine !== token) return resolve();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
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
export async function speakKokoro(text: string, voice: string, speed = 1, onDone?: () => void): Promise<void> {
  const model = await loadKokoro();
  stopKokoro();
  const mine = token;
  const chunks = chunkText(text);
  try {
    let next: Promise<RawAudio> | null = chunks.length ? model.generate(chunks[0], { voice, speed }) : null;
    for (let i = 0; i < chunks.length; i++) {
      const audio = await next!;
      if (mine !== token) return;
      next = i + 1 < chunks.length ? model.generate(chunks[i + 1], { voice, speed }) : null;
      await play(audio.toBlob(), mine);
      if (mine !== token) return;
    }
    onDone?.();
  } catch (e) {
    if (mine === token) throw e;
  }
}
