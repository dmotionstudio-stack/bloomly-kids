/**
 * Ranks the voices on a device by how natural and human they sound, and tells
 * girl-sounding from boy-sounding voices. Pure, so it is unit-tested.
 *
 * The most natural voices are the "neural" ones: Microsoft Edge's
 * "... Online (Natural)" voices, Apple's Premium/Enhanced voices, and Google's
 * voices. Old voices (Microsoft David/Zira, eSpeak, Apple's compact and novelty
 * voices) sound robotic and are ranked last.
 */
import type { VoiceStyle } from '../character/persona';

export interface SystemVoice {
  identifier: string;
  name: string;
  language: string;
  quality?: string;
}

export interface RankedVoice extends SystemVoice {
  /** Short friendly name for the picker, e.g. "Ava" or "Google UK". */
  label: string;
  gender: 'girl' | 'boy' | 'unknown';
  natural: boolean;
  /** Edge's child voice (Ana) and similar: a real young voice. */
  child: boolean;
  score: number;
}

const FEMALE = ['ana', 'ava', 'jenny', 'aria', 'emma', 'michelle', 'sara', 'samantha', 'karen', 'moira', 'tessa', 'serena', 'zoe', 'nicky', 'allison', 'susan', 'zira', 'sonia', 'libby', 'maisie', 'natasha', 'clara', 'emily', 'joanna', 'kendra', 'kimberly', 'salli', 'ivy', 'olivia', 'amy', 'catherine', 'hazel', 'heera', 'neerja', 'female', 'woman'];
const MALE = ['guy', 'andrew', 'brian', 'christopher', 'eric', 'roger', 'steffan', 'ryan', 'thomas', 'william', 'aaron', 'daniel', 'alex', 'tom', 'oliver', 'evan', 'nathan', 'arthur', 'rishi', 'david', 'mark', 'fred', 'george', 'james', 'liam', 'connor', 'matthew', 'justin', 'joey', 'kevin', 'ravi', 'male', 'man'];
const CHILD = ['ana', 'maisie', 'ivy', 'justin', 'kevin'];
const ROBOTIC = ['david', 'zira', 'mark', 'hazel', 'george', 'espeak', 'compact', 'fred', 'albert', 'bad news', 'good news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos', 'deranged', 'hysterical', 'jester', 'junior', 'kathy', 'organ', 'princess', 'ralph', 'superstar', 'trinoids', 'whisper', 'wobble', 'zarvox', 'grandma', 'grandpa', 'rocko', 'shelley', 'sandy', 'flo', 'eddy', 'reed'];
const NATURAL = ['natural', 'neural', 'premium', 'enhanced', 'online', 'wavenet', 'studio', 'journey', 'siri', 'network'];

const words = (v: SystemVoice) => `${v.name} ${v.identifier}`.toLowerCase().replace(/[^a-z#]+/g, ' ');
const hasWord = (text: string, list: string[]) => list.some((w) => new RegExp(`(^|[ #])${w}( |$)`).test(text));

export function genderOf(v: SystemVoice): RankedVoice['gender'] {
  const t = words(v);
  if (/google us english/.test(t)) return 'girl';
  // "female" contains "male", so check female words first.
  if (hasWord(t, FEMALE) || /#female|female/.test(t)) return 'girl';
  if (hasWord(t, MALE) || /#male/.test(t)) return 'boy';
  return 'unknown';
}

export function isNatural(v: SystemVoice): boolean {
  const t = words(v);
  if (v.quality === 'Enhanced' || v.quality === 'Premium') return true;
  if (hasWord(t, ROBOTIC) && !NATURAL.some((n) => t.includes(n))) return false;
  return NATURAL.some((n) => t.includes(n)) || t.includes('google');
}

export function labelOf(v: SystemVoice): string {
  const n = v.name;
  const ms = n.match(/^Microsoft (\w+)/);
  if (ms) return ms[1];
  const g = n.match(/^Google (US|UK) English (Female|Male)?/i);
  if (g) return `Google ${g[1].toUpperCase()}${g[2] ? ` ${g[2].toLowerCase()}` : ''}`;
  if (/^[a-z]{2}-[a-z]{2}-x-/i.test(n)) return `Voice ${n.split('-x-')[1].split(/[-#]/)[0].toUpperCase()}`;
  return n.replace(/\s*\(.*\)\s*/, '').trim() || n;
}

export function rankVoices(voices: SystemVoice[], lang = 'en-US'): RankedVoice[] {
  return voices
    .filter((v) => /^en([-_]|$)/i.test(v.language))
    .map((v) => {
      const t = words(v);
      const natural = isNatural(v);
      const child = hasWord(t, CHILD);
      let score = 0;
      if (natural) score += 100;
      if (t.includes('natural') || t.includes('neural') || v.quality === 'Premium') score += 30;
      if (v.quality === 'Enhanced') score += 20;
      if (child) score += 15;
      if (hasWord(t, ROBOTIC)) score -= 80;
      if (v.language.replace('_', '-').toLowerCase() === lang.toLowerCase()) score += 10;
      return { ...v, label: labelOf(v), gender: genderOf(v), natural, child, score };
    })
    .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
}

/** The best voice for a style: the most natural matching voice, or null for the system default. */
export function pickVoice(voices: SystemVoice[], style: VoiceStyle, lang = 'en-US'): RankedVoice | null {
  const ranked = rankVoices(voices, lang);
  return ranked.find((v) => v.gender === style) ?? ranked.find((v) => v.gender === 'unknown' && v.natural) ?? null;
}
