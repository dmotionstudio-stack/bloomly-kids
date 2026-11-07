/** Chooses the system voice that best fits a kid voice style. Pure, so it is unit-tested. */
import type { KidVoice } from '../character/persona';

export interface SystemVoice {
  identifier: string;
  name: string;
  language: string;
  quality?: string;
}

const isEnglish = (v: SystemVoice) => /^en([-_]|$)/i.test(v.language);

function hasHint(v: SystemVoice, hints: string[], excludeFemale: boolean): boolean {
  const text = `${v.name} ${v.identifier}`.toLowerCase();
  if (excludeFemale && text.includes('female')) return false;
  return hints.some((h) => text.includes(h));
}

export function pickVoice(voices: SystemVoice[], style: KidVoice, isBoy: boolean, lang = 'en-US'): SystemVoice | null {
  const english = voices.filter(isEnglish);
  if (!english.length) return null;
  const sameRegion = (v: SystemVoice) => v.language.replace('_', '-').toLowerCase() === lang.toLowerCase();
  const enhanced = (v: SystemVoice) => (v.quality === 'Enhanced' ? 1 : 0);

  // 1. A known voice name, in the order listed (best first), preferring the child's region.
  for (const name of style.preferredNames) {
    const n = name.toLowerCase();
    const matches = english.filter((v) => v.name.toLowerCase().includes(n) || v.identifier.toLowerCase().includes(n));
    if (isBoy) {
      // "Google UK English Female" contains "male"; never pick a female voice for the boy.
      const ok = matches.filter((v) => !`${v.name} ${v.identifier}`.toLowerCase().includes('female'));
      if (ok.length) return ok.sort((a, b) => Number(sameRegion(b)) - Number(sameRegion(a)) || enhanced(b) - enhanced(a))[0];
    } else if (matches.length) {
      return matches.sort((a, b) => Number(sameRegion(b)) - Number(sameRegion(a)) || enhanced(b) - enhanced(a))[0];
    }
  }
  // 2. A voice whose name says its gender.
  const hinted = english.filter((v) => hasHint(v, style.hints, isBoy));
  if (hinted.length) return hinted.sort((a, b) => Number(sameRegion(b)) - Number(sameRegion(a)))[0];
  // 3. Nothing known: let the system default speak (the raised pitch still makes it childlike).
  return null;
}
