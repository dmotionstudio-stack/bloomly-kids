/**
 * A small, honest grammar toolkit for the Homework Helper. It uses a curated
 * lexicon (src/content/homework.json) plus a few spelling rules. It exists so
 * the coach can CHECK a child's own answer ("is runs a verb in this
 * sentence?", "is the plural of box boxes?") and build rule-based hints. It is
 * deliberately conservative: when it does not know a word it says so instead
 * of marking the child wrong.
 */
import hw from '../content/homework.json';

export type POS = 'noun' | 'verb' | 'adjective' | 'adverb' | 'pronoun';

interface Lexicon {
  nouns: string[];
  verbs: string[];
  adjectives: string[];
  adverbs: string[];
  pronouns: string[];
  irregularPlurals: Record<string, string>;
  irregularPast: Record<string, string>;
}
const G = hw.grammar as Lexicon;

const VOWELS = 'aeiou';
const isVowel = (c: string | undefined) => !!c && VOWELS.includes(c);
const endsConsonantY = (w: string) => /[^aeiou]y$/.test(w);
/** A one-vowel word ending consonant-vowel-consonant (hop, stop, skip), which doubles its last letter. */
const isShortCVC = (w: string) => w.length <= 5 && (w.match(/[aeiou]/g) ?? []).length === 1 && /[^aeiou][aeiou][^aeiouwxy]$/.test(w);

// ---------------------------------------------------------------- plurals

export type PluralRule = 'irregular' | 'es' | 'ies' | 'oes' | 's';
const OES = ['hero', 'potato', 'tomato', 'echo', 'volcano'];

export function pluralRule(word: string): PluralRule {
  const w = word.toLowerCase();
  if (G.irregularPlurals[w]) return 'irregular';
  if (/(s|x|z|ch|sh)$/.test(w)) return 'es';
  if (endsConsonantY(w)) return 'ies';
  if (OES.includes(w)) return 'oes';
  return 's';
}

export function pluralOf(word: string): string {
  const w = word.toLowerCase();
  switch (pluralRule(w)) {
    case 'irregular':
      return G.irregularPlurals[w];
    case 'es':
    case 'oes':
      return `${w}es`;
    case 'ies':
      return `${w.slice(0, -1)}ies`;
    default:
      return `${w}s`;
  }
}

// ------------------------------------------------------------ verb endings

export type PastRule = 'irregular' | 'd' | 'ied' | 'double' | 'ed';

export function pastRule(word: string): PastRule {
  const w = word.toLowerCase();
  if (G.irregularPast[w]) return 'irregular';
  if (w.endsWith('e')) return 'd';
  if (endsConsonantY(w)) return 'ied';
  if (isShortCVC(w)) return 'double';
  return 'ed';
}

export function pastTenseOf(word: string): string {
  const w = word.toLowerCase();
  switch (pastRule(w)) {
    case 'irregular':
      return G.irregularPast[w];
    case 'd':
      return `${w}d`;
    case 'ied':
      return `${w.slice(0, -1)}ied`;
    case 'double':
      return `${w}${w[w.length - 1]}ed`;
    default:
      return `${w}ed`;
  }
}

export function thirdPersonOf(word: string): string {
  const w = word.toLowerCase();
  if (w === 'go') return 'goes';
  if (w === 'do') return 'does';
  if (w === 'have') return 'has';
  if (/(s|x|z|ch|sh)$/.test(w)) return `${w}es`;
  if (endsConsonantY(w)) return `${w.slice(0, -1)}ies`;
  return `${w}s`;
}

export function ingOf(word: string): string {
  const w = word.toLowerCase();
  if (w.endsWith('ie')) return `${w.slice(0, -2)}ying`;
  if (w.endsWith('e') && !w.endsWith('ee')) return `${w.slice(0, -1)}ing`;
  if (isShortCVC(w)) return `${w}${w[w.length - 1]}ing`;
  return `${w}ing`;
}

// ---------------------------------------------------------- parts of speech

const nounSet = new Set<string>();
const verbForms = new Set<string>();
for (const n of G.nouns) {
  nounSet.add(n);
  nounSet.add(pluralOf(n));
}
for (const v of G.verbs) {
  [v, thirdPersonOf(v), ingOf(v), pastTenseOf(v)].forEach((f) => verbForms.add(f));
}
const adjSet = new Set(G.adjectives);
const advSet = new Set(G.adverbs);
const pronounSet = new Set(G.pronouns);

export function tokenize(sentence: string): string[] {
  return sentence.toLowerCase().match(/[a-z']+/g) ?? [];
}

/** Every part of speech the lexicon knows this word as (empty when it does not know the word). */
export function posOf(token: string): POS[] {
  const t = token.toLowerCase().replace(/[^a-z']/g, '');
  const tags: POS[] = [];
  if (nounSet.has(t)) tags.push('noun');
  if (verbForms.has(t)) tags.push('verb');
  if (adjSet.has(t)) tags.push('adjective');
  if (advSet.has(t) || (t.endsWith('ly') && t.length > 4 && !nounSet.has(t))) tags.push('adverb');
  if (pronounSet.has(t)) tags.push('pronoun');
  return tags;
}

/** Words in the sentence the lexicon knows as the given part of speech (no repeats, in order). */
export function wordsWithPos(sentence: string, pos: POS): string[] {
  const out: string[] = [];
  for (const t of tokenize(sentence)) if (posOf(t).includes(pos) && !out.includes(t)) out.push(t);
  return out;
}

export const POS_DEFINITION: Record<POS, string> = {
  noun: 'A noun names a person, an animal, a place or a thing.',
  verb: 'A verb is an action word. It tells what someone or something does.',
  adjective: 'An adjective describes a noun. It tells what something is like.',
  adverb: 'An adverb tells how, when or where something happens.',
  pronoun: 'A pronoun takes the place of a noun, like he, she, it or they.',
};

export const POS_PLAIN: Record<POS, string> = {
  noun: 'names a person, animal, place or thing, so it is a noun',
  verb: 'shows an action, so it is a verb',
  adjective: 'describes something, so it is an adjective',
  adverb: 'tells how, when or where, so it is an adverb',
  pronoun: 'takes the place of a noun, so it is a pronoun',
};

// ------------------------------------------------------ sentence punctuation

const QUESTION_STARTS = ['who', 'what', 'where', 'when', 'why', 'how', 'can', 'could', 'do', 'does', 'did', 'is', 'are', 'was', 'were', 'will', 'would', 'should'];

/** The sentence with a capital first letter, a capital "I", and an end mark. (Words are never changed.) */
export function fixSentence(sentence: string): string {
  let s = sentence.trim().replace(/\s+/g, ' ');
  if (!s) return s;
  s = s.replace(/\bi\b/g, 'I');
  s = s[0].toUpperCase() + s.slice(1);
  if (!/[.!?]["')]*$/.test(s)) s += QUESTION_STARTS.includes(tokenize(s)[0] ?? '') ? '?' : '.';
  return s;
}

export type SentenceSlip = 'missing_capital' | 'missing_punctuation' | 'lowercase_i' | 'other';

/** What is still wrong with the child's version of a sentence, or null when it is right. */
export function sentenceSlip(attempt: string, original: string): SentenceSlip | null {
  const a = attempt.trim().replace(/\s+/g, ' ');
  const target = fixSentence(original);
  if (a === target) return null;
  if (a && a[0] !== a[0].toUpperCase()) return 'missing_capital';
  if (!/[.!?]["')]*$/.test(a)) return 'missing_punctuation';
  if (/\bi\b/.test(a)) return 'lowercase_i';
  return 'other';
}

// ------------------------------------------------------------- word chunks

/** A rough split into sound chunks, for "say it in pieces" hints. The pieces always join back to the word. */
export function syllableChunks(word: string): string[] {
  const w = word.toLowerCase();
  const groups = [...w.matchAll(/[aeiouy]+/g)];
  if (groups.length <= 1) return [w];
  const cuts: number[] = [];
  for (let i = 0; i < groups.length - 1; i++) {
    const endPrev = (groups[i].index ?? 0) + groups[i][0].length;
    const gap = (groups[i + 1].index ?? 0) - endPrev;
    if (gap === 0) continue;
    // one consonant goes with the next chunk (be-cause); a cluster is split after its first letter (rab-bit)
    cuts.push(gap === 1 ? endPrev : endPrev + 1);
  }
  const last = groups[groups.length - 1];
  // a final silent "e" belongs to the chunk before it
  if (/[^aeiouy]e$/.test(w) && last[0] === 'e' && last.index === w.length - 1) cuts.pop();
  const parts: string[] = [];
  let prev = 0;
  for (const cut of cuts) {
    parts.push(w.slice(prev, cut));
    prev = cut;
  }
  parts.push(w.slice(prev));
  return parts.filter(Boolean);
}
