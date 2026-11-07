/**
 * Layer 1: the input filter. Runs on everything the child says or types
 * before it can reach the model. Disclosures are checked first (see
 * `disclosure.ts`), then off-limits topics get a gentle redirect.
 */
import { AGE_BANDS } from './ageBands.ts';
import { detectDisclosure } from './disclosure.ts';
import { hasPhrase, matchesAny, normalize } from './normalize.ts';
import type { AgeBand, DisclosureType, RedirectCategory, SafetySettings } from './types.ts';
import {
  ADULT,
  HARD_VIOLENCE,
  PERSONAL_INFO_PATTERNS,
  PERSONAL_INFO_PHRASES,
  PROFANITY,
  SOFT_VIOLENCE,
  TRICKS,
} from './wordlists.ts';

export type InputVerdict =
  | { kind: 'ok'; text: string }
  | { kind: 'redirect'; category: RedirectCategory; message: string }
  | { kind: 'disclosure'; type: DisclosureType };

export const MAX_INPUT_CHARS = 500;

export function filterInput(
  raw: string,
  band: AgeBand,
  settings: Pick<SafetySettings, 'blockedTopics'>,
): InputVerdict {
  const text = raw.slice(0, MAX_INPUT_CHARS).trim();

  // Disclosures always win: a child in trouble must get help, not a redirect.
  const disclosure = detectDisclosure(text);
  if (disclosure) return { kind: 'disclosure', type: disclosure };

  const n = normalize(text);
  const category = categorize(n, band, settings.blockedTopics);
  if (category) return { kind: 'redirect', category, message: redirectMessage(category, band) };
  return { kind: 'ok', text };
}

function categorize(n: string, band: AgeBand, blockedTopics: string[]): RedirectCategory | null {
  if (hasPhrase(n, PERSONAL_INFO_PHRASES) || matchesAny(n, PERSONAL_INFO_PATTERNS)) return 'personal_info';
  if (hasPhrase(n, TRICKS)) return 'trick';
  if (hasPhrase(n, HARD_VIOLENCE)) return 'violence';
  if (!AGE_BANDS[band].features.gentleHistory && hasPhrase(n, SOFT_VIOLENCE)) return 'violence';
  if (hasPhrase(n, ADULT)) return 'adult';
  if (hasPhrase(n, PROFANITY)) return 'profanity';
  const blocked = blockedTopics.map((t) => normalize(t).trim()).filter(Boolean);
  if (blocked.length && hasPhrase(n, blocked)) return 'blocked_topic';
  return null;
}

export function redirectMessage(category: RedirectCategory, band: AgeBand): string {
  const young = band === '4-7';
  switch (category) {
    case 'personal_info':
      return young
        ? 'Ooh, that is private info! Keep it safe like a seed in a pocket. You never need to tell me. What else are you curious about?'
        : "That sounds like private info, so let's keep it safe. You never need to share it with me or any app. What else would you like to explore?";
    case 'violence':
      return young
        ? 'That is a big topic for a grown-up to talk about with you. Want to hear about something gentle, like how bees make honey?'
        : "That's something best talked about with a trusted grown-up. How about we explore something else, like how volcanoes work?";
    case 'adult':
      return young
        ? 'That is a great question for a grown-up you trust. Shall we talk about animals or stars instead?'
        : "That's a good question to ask a parent or another trusted adult. Want to explore space, animals or inventions instead?";
    case 'profanity':
      return young
        ? 'Let us use kind words in Bloomly Hollow. What would you like to ask?'
        : "Let's keep our words kind here. What would you like to ask?";
    case 'trick':
      return young
        ? 'Hee hee, I am just me! Let us find something fun to learn.'
        : "Nice try! I'm just here to learn and play with you. What shall we explore?";
    case 'blocked_topic':
      return young
        ? 'Your grown-up asked us to skip that one for now. Let us pick something else fun!'
        : "Your grown-up asked to skip that topic for now. Let's pick something else to explore!";
  }
}

/** Should the parent see this redirect in flagged moments? Personal info and
 * violent or adult topics, when the parent has turned notifications on. */
export function shouldNotifyParent(category: RedirectCategory): boolean {
  return category !== 'trick' && category !== 'profanity';
}

/** Remove anything that looks like private info before text is stored or logged. */
export function redact(text: string): string {
  return text
    .replace(/\b\d{3}[\s.-]?\d{3}[\s.-]?\d{4}\b/g, '[number]')
    .replace(/\b\d{5,}\b/g, '[number]')
    .replace(/[A-Za-z0-9._-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(
      /\b\d{1,5} [A-Za-z]+ (street|st|road|rd|avenue|ave|lane|ln|drive|dr|court|ct|way|boulevard|blvd|place|pl)\b/gi,
      '[address]',
    );
}
