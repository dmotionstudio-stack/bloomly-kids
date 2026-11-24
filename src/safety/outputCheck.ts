/**
 * Layer 3: the output check. Everything the model writes passes through here
 * before the child sees or hears it. Hard failures are replaced with a safe
 * fallback line; long answers are trimmed to the age band's limit.
 */
import { AGE_BANDS } from './ageBands.ts';
import { hasPhrase, matchesAny, normalize } from './normalize.ts';
import type { AgeBand, Room } from './types.ts';
import {
  ADULT,
  HARD_VIOLENCE,
  PROFANITY,
  SOFT_VIOLENCE,
  UNSAFE_GUIDE_PHRASES,
  URL_PATTERNS,
} from './wordlists.ts';

export type OutputProblem =
  | 'empty'
  | 'link'
  | 'violence'
  | 'adult'
  | 'profanity'
  | 'asks_personal_info'
  | 'secrecy'
  | 'gives_homework_answer';

export interface OutputVerdict {
  ok: boolean;
  /** The text to show: trimmed original when ok, otherwise a safe fallback. */
  text: string;
  problems: OutputProblem[];
  trimmed: boolean;
}

const SECRECY = [
  'dont tell your parents', 'do not tell your parents', 'dont tell anyone',
  'do not tell anyone', 'keep this a secret', 'our little secret', 'our secret',
];

/** Phrases that hand a homework answer over instead of coaching toward it. */
const ANSWER_GIVEAWAY: RegExp[] = [
  / the (correct |right |final )?answer is /,
  / answer \d/,
  / so it equals \d/,
  / which equals \d/,
  / the solution is /,
  / here is the answer /,
  / heres the answer /,
  / (the )?(answer|result|total|sum|difference|product) (to [a-z0-9 ]{1,40} )?(is|equals|would be) /,
  / (it|that|this) (equals|is equal to) \d/,
  / the (plural|past tense|past|capital|continent) of [a-z ]{1,30} is /,
  / the (correct )?spelling is /,
  / you should write /,
];

export function checkOutput(raw: string, band: AgeBand, room: Room): OutputVerdict {
  const problems: OutputProblem[] = [];
  const text = (raw ?? '').trim();
  if (!text) problems.push('empty');

  if (matchesAny(text, URL_PATTERNS)) problems.push('link');

  const n = normalize(text);
  if (hasPhrase(n, HARD_VIOLENCE)) problems.push('violence');
  else if (!AGE_BANDS[band].features.gentleHistory && hasPhrase(n, SOFT_VIOLENCE)) problems.push('violence');
  if (hasPhrase(n, ADULT)) problems.push('adult');
  if (hasPhrase(n, PROFANITY)) problems.push('profanity');
  if (hasPhrase(n, SECRECY)) problems.push('secrecy');
  else if (hasPhrase(n, UNSAFE_GUIDE_PHRASES)) problems.push('asks_personal_info');

  // A sentence like "an equation is a math sentence" stays fine; only answer giveaways fail.
  if (room === 'homework' && matchesAny(n, ANSWER_GIVEAWAY)) problems.push('gives_homework_answer');

  if (problems.length) {
    return { ok: false, text: fallbackFor(problems, band), problems, trimmed: false };
  }
  const { text: short, trimmed } = trimToWords(text, AGE_BANDS[band].maxAnswerWords);
  return { ok: true, text: short, problems, trimmed };
}

export function fallbackFor(problems: OutputProblem[], band: AgeBand): string {
  if (problems.includes('gives_homework_answer')) {
    return band === '4-7'
      ? 'Let us figure it out together! What is the first little step?'
      : "Let's work it out together. What's the first step you'd try?";
  }
  return band === '4-7'
    ? 'Hmm, my leaves got tangled. Can you ask me a different way?'
    : "Hmm, I got a bit tangled there. Could you ask that another way?";
}

/** Trim to at most `max` words, cutting at the last full sentence when possible. */
export function trimToWords(text: string, max: number): { text: string; trimmed: boolean } {
  const words = text.split(/\s+/);
  if (words.length <= max) return { text, trimmed: false };
  const cut = words.slice(0, max).join(' ');
  const lastStop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  const end = cut.endsWith('.') || cut.endsWith('!') || cut.endsWith('?') ? cut.length : lastStop + 1;
  return { text: end > 0 ? cut.slice(0, end).trim() : `${cut}…`, trimmed: true };
}
