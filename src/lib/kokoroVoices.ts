/**
 * Kokoro-82M voices (Apache-2.0, runs on the device). Grades are the model
 * author's own estimate of voice quality (A best). There are no child voices:
 * these are warm young-adult voices, which still suit a friendly guide.
 * Pure data and text helpers, so they are unit-tested.
 */
export interface KokoroVoice {
  id: string;
  label: string;
  gender: 'girl' | 'boy';
  accent: 'US' | 'UK';
  grade: string;
}

export const KOKORO_VOICES: KokoroVoice[] = [
  { id: 'af_heart', label: 'Heart', gender: 'girl', accent: 'US', grade: 'A' },
  { id: 'af_bella', label: 'Bella', gender: 'girl', accent: 'US', grade: 'A-' },
  { id: 'af_nicole', label: 'Nicole', gender: 'girl', accent: 'US', grade: 'B-' },
  { id: 'af_sarah', label: 'Sarah', gender: 'girl', accent: 'US', grade: 'C+' },
  { id: 'bf_emma', label: 'Emma', gender: 'girl', accent: 'UK', grade: 'B-' },
  { id: 'am_michael', label: 'Michael', gender: 'boy', accent: 'US', grade: 'C+' },
  { id: 'am_fenrir', label: 'Fenrir', gender: 'boy', accent: 'US', grade: 'C+' },
  { id: 'am_puck', label: 'Puck', gender: 'boy', accent: 'US', grade: 'C+' },
  { id: 'bm_george', label: 'George', gender: 'boy', accent: 'UK', grade: 'C' },
];

/**
 * "Younger sound" levels: how much to lift a voice's pitch. Kept gentle on
 * purpose (pushing pitch far makes speech sound like a chipmunk or a robot).
 * 0 = the voice as it is, 1 = a little younger, 2 = young kid.
 */
export const YOUNGER_LEVELS = [
  { level: 0, label: 'Natural', pitch: 1 },
  { level: 1, label: 'A bit younger', pitch: 1.1 },
  { level: 2, label: 'Young kid', pitch: 1.2 },
] as const;

export function youngerPitch(level: number | undefined): number {
  return YOUNGER_LEVELS.find((l) => l.level === level)?.pitch ?? 1;
}

/** The voices in the phone build's US English model (react-native-executorch). */
export const NATIVE_KOKORO_VOICES = ['af_heart', 'af_sarah', 'am_michael'];

export const MODEL_REPO = 'onnx-community/Kokoro-82M-v1.0-ONNX';
export const LOCAL_MODEL_BASE = '/kokoro-model/';

/**
 * Maps a Hugging Face URL for the Kokoro model files to the copy served by this
 * app (public/kokoro-model), or null for any other URL. The loader tries the
 * local copy first and falls back to Hugging Face if it isn't there.
 */
export function localModelUrl(url: string, base = LOCAL_MODEL_BASE): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.hostname !== 'huggingface.co') return null;
  const prefix = `/${MODEL_REPO}/resolve/`;
  if (!u.pathname.startsWith(prefix)) return null;
  // After the prefix comes the revision (such as "main"), then the file path.
  const rest = u.pathname.slice(prefix.length).split('/');
  const file = rest.slice(1).join('/');
  if (!file || rest.includes('..') || rest.includes('.')) return null;
  return base + file;
}

/** The files the browser needs, relative to the model repo. */
export const MODEL_FILES = [
  'config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'onnx/model_quantized.onnx',
  ...KOKORO_VOICES.map((v) => `voices/${v.id}.bin`),
];

export const DEFAULT_KOKORO_VOICE: Record<'girl' | 'boy', string> = { girl: 'af_heart', boy: 'am_michael' };

export const kokoroVoiceById = (id: string | null | undefined) => KOKORO_VOICES.find((v) => v.id === id) ?? null;

/**
 * Split text into sentence groups of at most `max` characters. Kokoro sounds
 * best on short-to-medium passages and rushes on very long ones.
 */
export function chunkText(text: string, max = 220): string[] {
  const sentences = text.replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) ?? [];
  const chunks: string[] = [];
  let cur = '';
  const push = () => {
    if (cur.trim()) chunks.push(cur.trim());
    cur = '';
  };
  for (const raw of sentences) {
    let s = raw.trim();
    // A single very long sentence is cut at the last space before the limit.
    while (s.length > max) {
      const cut = s.lastIndexOf(' ', max);
      const at = cut > 40 ? cut : max;
      if (cur) push();
      chunks.push(s.slice(0, at).trim());
      s = s.slice(at).trim();
    }
    if (!s) continue;
    if ((cur + ' ' + s).trim().length > max) push();
    cur = (cur + ' ' + s).trim();
  }
  push();
  return chunks;
}
