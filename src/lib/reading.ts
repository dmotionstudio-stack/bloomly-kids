/**
 * Reading room logic: phonics and word parts, sight words, spelling and short
 * comprehension. All content comes from the curated bundled library
 * (src/content/reading.json); nothing is invented by an AI.
 *
 * Like Math Gym, every wrong choice stands for a *specific* slip, so feedback
 * can be exact ("You left a letter out near the end of the word"), and the
 * slips are counted for the parent report. Hints coach and never give the answer.
 */
import type { ReadingSkill } from '../content/skillLabels';
import readingJson from '../content/reading.json';
import type { AgeBand } from '../safety/types';
import type { MistakeReason } from './mistakeLabels';

type Rand = () => number;
const int = (r: Rand, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

// ------------------------------------------------------------------- data

interface Data {
  phonics: {
    young: {
      beginning: { word: string; emoji: string; sound: string; level: number }[];
      rhymes: { family: string; words: string[] }[];
      vowels: { vowel: string; long: string[]; short: string[] }[];
    };
    older: {
      syllables: { word: string; count: number }[];
      prefixes: Part[];
      suffixes: Part[];
      roots: Part[];
    };
  };
  sightWords: { level: number; band: AgeBand; words: string[] }[];
  spelling: { band: AgeBand; level: number; word: string; sentence: string }[];
  passages: Passage[];
}
interface Part {
  part: string;
  meaning: string;
  examples: string[];
}
export interface PassageQuestion {
  q: string;
  choices: string[];
  answer: number;
  kind: 'literal' | 'inference' | 'vocab';
  /** Index of the sentence that holds the evidence. */
  evidence: number;
}
export interface Passage {
  id: string;
  title: string;
  emoji: string;
  level: number;
  bands: AgeBand[];
  text: string;
  questions: PassageQuestion[];
}

const data = readingJson as unknown as Data;

/** Top level of each reading skill. */
export const READING_MAX_LEVEL: Record<ReadingSkill, number> = { phonics: 4, sightwords: 4, spelling: 4, comprehension: 3 };

export const bandKey = (band: AgeBand) => (band === '4-7' ? 'young' : 'older');

// ------------------------------------------------------- shared question shape

export interface ReadingMistake {
  reason: MistakeReason;
  text: string;
}

export interface ReadingQuestion {
  skill: 'phonics' | 'sightwords';
  level: number;
  prompt: string;
  /** Text to read aloud (a word to listen to), if any. */
  spoken?: string;
  emoji?: string;
  answer: string;
  choices: string[];
  wrong: Record<string, ReadingMistake>;
  hints: string[];
  /** A curated key for the thing practised ("sound:sh", "word:because"), used to find tricky items for parents. Never child text. */
  topic: string;
}

function shuffle<T>(a: T[], r: Rand): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickN<T>(pool: T[], n: number, r: Rand): T[] {
  return shuffle(pool, r).slice(0, n);
}

function assemble(
  skill: 'phonics' | 'sightwords',
  level: number,
  prompt: string,
  answer: string,
  distractors: { value: string; reason: MistakeReason; text: string }[],
  r: Rand,
  hints: string[],
  topic: string,
  extra: { spoken?: string; emoji?: string } = {},
): ReadingQuestion {
  const wrong: Record<string, ReadingMistake> = {};
  for (const d of distractors) if (d.value !== answer && !wrong[d.value]) wrong[d.value] = { reason: d.reason, text: d.text };
  return { skill, level, prompt, answer, choices: shuffle([answer, ...Object.keys(wrong)], r), wrong, hints, topic, ...extra };
}

// --------------------------------------------------------------- phonics

export function makePhonicsQuestion(band: AgeBand, level: number, r: Rand = Math.random, nChoices = 3): ReadingQuestion {
  const L = Math.max(1, Math.min(READING_MAX_LEVEL.phonics, level));
  return band === '4-7' ? youngPhonics(L, r, nChoices) : olderPhonics(L, r, nChoices);
}

function youngPhonics(L: number, r: Rand, n: number): ReadingQuestion {
  const d = data.phonics.young;
  if (L === 1 || L === 3) {
    const items = d.beginning.filter((b) => b.level === L);
    const it = items[int(r, 0, items.length - 1)];
    const others = [...new Set(items.map((b) => b.sound).filter((s) => s !== it.sound))];
    return assemble(
      'phonics',
      L,
      `What sound does "${it.word}" start with?`,
      it.sound,
      pickN(others, n - 1, r).map((v) => ({ value: v, reason: 'wrong_sound' as const, text: `You picked "${v}". Say "${it.word}" slowly and listen for the very first sound.` })),
      r,
      ['Say the word slowly and stretch out the first sound.', 'Think of another word that starts the same way.', 'Say each choice out loud. Which one starts the word?'],
      `sound:${it.sound}`,
      { spoken: it.word, emoji: it.emoji },
    );
  }
  if (L === 2) {
    const fam = d.rhymes[int(r, 0, d.rhymes.length - 1)];
    const target = fam.words[int(r, 0, fam.words.length - 1)];
    const correct = fam.words.filter((w) => w !== target)[int(r, 0, fam.words.length - 2)];
    const outside = d.rhymes.filter((f) => f.family !== fam.family).flatMap((f) => f.words);
    return assemble(
      'phonics',
      L,
      `Which word rhymes with "${target}"?`,
      correct,
      pickN(outside, n - 1, r).map((v) => ({ value: v, reason: 'wrong_rhyme' as const, text: `"${v}" ends with a different sound than "${target}". Rhyming words end the same way.` })),
      r,
      ['Rhyming words sound the same at the end.', `Read "${target}" out loud and listen to how it ends.`, 'Try each choice out loud. Does it end with the same sound?'],
      `rhyme:${fam.family}`,
      { spoken: target },
    );
  }
  // L4: long and short vowels
  const grp = d.vowels[int(r, 0, d.vowels.length - 1)];
  const correct = grp.long[int(r, 0, grp.long.length - 1)];
  return assemble(
    'phonics',
    L,
    `Which word has the LONG "${grp.vowel}" sound? (The vowel says its own name.)`,
    correct,
    pickN(grp.short, n - 1, r).map((v) => ({ value: v, reason: 'wrong_sound' as const, text: `"${v}" has the short ${grp.vowel} sound. The long ${grp.vowel} says its name, like the letter ${grp.vowel.toUpperCase()}.` })),
    r,
    ['A long vowel says its own name: a, e, i, o or u.', 'Say each word slowly and listen to the vowel.', 'Long vowels often come with a silent e at the end, or with two vowels side by side.'],
    `vowel:${grp.vowel}`,
  );
}

function olderPhonics(L: number, r: Rand, n: number): ReadingQuestion {
  const d = data.phonics.older;
  if (L === 1) {
    const it = d.syllables[int(r, 0, d.syllables.length - 1)];
    const options = [1, 2, 3, 4, 5, 6].filter((x) => x !== it.count);
    const near = options.sort((a, b) => Math.abs(a - it.count) - Math.abs(b - it.count)).slice(0, 3);
    return assemble(
      'phonics',
      L,
      `How many syllables are in "${it.word}"?`,
      String(it.count),
      pickN(near, n - 1, r).map((v) => ({ value: String(v), reason: 'wrong_count' as const, text: `You picked ${v}. Say "${it.word}" slowly and clap once for every beat you hear.` })),
      r,
      ['Say the word slowly and clap once for each beat.', 'Every syllable has exactly one vowel sound.', 'Put your hand under your chin: it drops once for every syllable.'],
      `syllables:${it.word}`,
      { spoken: it.word },
    );
  }
  const list = L === 2 ? d.prefixes : L === 3 ? d.suffixes : d.roots;
  const kind = L === 2 ? 'prefix' : L === 3 ? 'suffix' : 'root';
  const it = list[int(r, 0, list.length - 1)];
  const example = it.examples[int(r, 0, it.examples.length - 1)];
  const others = [...new Set(list.map((p) => p.meaning).filter((m) => m !== it.meaning))];
  return assemble(
    'phonics',
    L,
    `What does the ${kind} "${it.part}" mean, as in "${example}"?`,
    it.meaning,
    pickN(others, n - 1, r).map((v) => ({ value: v, reason: 'wrong_meaning' as const, text: `"${v}" is not quite right. Cover the ${kind} in "${example}", think about the rest of the word, then see how the ${kind} changes it.` })),
    r,
    ['Cover the part you know and read the rest of the word.', `Other words with ${it.part}: ${it.examples.filter((e) => e !== example).join(', ') || 'think of one you know'}.`, 'Think about how the meaning changes when the part is added.'],
    `${kind}:${it.part}`,
    { spoken: example },
  );
}

// ------------------------------------------------------------ sight words

/** How alike two words look: shared first and last letters, similar length, few edits. */
export function lookSimilarity(a: string, b: string): number {
  return (a[0] === b[0] ? 3 : 0) + (a[a.length - 1] === b[b.length - 1] ? 1 : 0) - Math.abs(a.length - b.length) - editDistance(a, b);
}

export function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

/** Words from the pool that look most like `word`, chosen randomly among the closest few. */
export function lookAlikes(word: string, pool: string[], n: number, r: Rand = Math.random): string[] {
  const lower = word.toLowerCase();
  const ranked = [...new Set(pool.map((w) => w.toLowerCase()))]
    .filter((w) => w !== lower)
    .sort((x, y) => lookSimilarity(lower, y) - lookSimilarity(lower, x));
  return pickN(ranked.slice(0, Math.max(n + 3, 6)), n, r);
}

export function sightWordsFor(band: AgeBand, level: number): string[] {
  return data.sightWords.filter((s) => s.band === band && s.level === level).flatMap((s) => s.words);
}

export function makeSightQuestion(band: AgeBand, level: number, r: Rand = Math.random, nChoices = 3): ReadingQuestion {
  const L = Math.max(1, Math.min(READING_MAX_LEVEL.sightwords, level));
  const words = sightWordsFor(band, L);
  const word = words[int(r, 0, words.length - 1)];
  const pool = data.sightWords.filter((s) => s.band === band && s.level <= L + 1).flatMap((s) => s.words);
  const lower = word.toLowerCase();
  return assemble(
    'sightwords',
    L,
    'Listen, then tap the word you hear.',
    lower,
    lookAlikes(word, pool, nChoices - 1, r).map((v) => ({
      value: v,
      reason: 'look_alike' as const,
      text: `"${v}" looks a bit like the word you heard, but check the middle and the end of the letters. Listen again.`,
    })),
    r,
    ['Listen again and think about the very first sound.', `The word starts with the letter "${lower[0]}".`, `The word has ${lower.length} letters.`],
    `word:${lower}`,
    { spoken: lower },
  );
}

// ---------------------------------------------------------------- spelling

export interface SpellingItem {
  word: string;
  sentence: string;
  level: number;
  /** Letter tiles for tap-to-spell (the word's letters plus two extras), shuffled. */
  tiles: string[];
  hints: string[];
  topic: string;
}

export function spellingWordsFor(band: AgeBand, level: number) {
  return data.spelling.filter((s) => s.band === band && s.level === level);
}

/** `step` 0 shows blanks, 1 the first letter, 2 the first and last letters. */
export function spellingPattern(word: string, step: number): string {
  const letters = word.split('');
  return letters
    .map((ch, i) => (step >= 1 && i === 0) || (step >= 2 && i === letters.length - 1) ? ch : '_')
    .join(' ');
}

export function makeSpellingItem(band: AgeBand, level: number, r: Rand = Math.random, recent: string[] = []): SpellingItem {
  const L = Math.max(1, Math.min(READING_MAX_LEVEL.spelling, level));
  const all = spellingWordsFor(band, L);
  const fresh = all.filter((w) => !recent.includes(w.word));
  const pool = fresh.length ? fresh : all;
  const it = pool[int(r, 0, pool.length - 1)];
  const alphabet = 'abcdefghijklmnopqrstuvwxyz'.split('').filter((c) => !it.word.toLowerCase().includes(c));
  const extras = pickN(alphabet, 2, r);
  return {
    word: it.word,
    sentence: it.sentence,
    level: L,
    tiles: shuffle([...it.word.toLowerCase().split(''), ...extras], r),
    hints: [`The word has ${it.word.length} letters: ${spellingPattern(it.word, 0)}`, `It starts with "${it.word[0].toLowerCase()}": ${spellingPattern(it.word, 1)}`, `Say it slowly, one sound at a time: ${spellingPattern(it.word, 2)}`],
    topic: `spell:${it.word.toLowerCase()}`,
  };
}

export interface SpellingResult {
  correct: boolean;
  reason?: MistakeReason;
  /** Kind feedback naming the exact slip (without writing out the word). */
  text: string;
  /** Where the problem is, 0-based, when it can be pinpointed. */
  position?: number;
}

const VOWELS = 'aeiou';

function placeName(i: number, len: number): string {
  if (i === 0) return 'at the start of the word';
  if (i >= len - 1) return 'at the end of the word';
  return 'in the middle of the word';
}

/** Compare an attempt with the target and say exactly what is different. */
export function diagnoseSpelling(attempt: string, target: string): SpellingResult {
  const a = attempt.trim().toLowerCase();
  const t = target.trim().toLowerCase();
  if (!a) return { correct: false, reason: 'missing_letter', text: 'Tap or type some letters to have a try.' };
  if (a === t) return { correct: true, text: 'Yes! You spelled it correctly.' };

  if (a.length === t.length) {
    const diffs = [...t].map((ch, i) => (a[i] === ch ? -1 : i)).filter((i) => i >= 0);
    if (diffs.length === 2 && diffs[1] === diffs[0] + 1 && a[diffs[0]] === t[diffs[1]] && a[diffs[1]] === t[diffs[0]]) {
      return { correct: false, reason: 'swapped_letters', position: diffs[0], text: `Two letters are swapped ${placeName(diffs[0], t.length)}. You have the right letters, just in the wrong order.` };
    }
    if (diffs.length === 1) {
      const i = diffs[0];
      if (VOWELS.includes(a[i]) && VOWELS.includes(t[i])) {
        return { correct: false, reason: 'wrong_vowel', position: i, text: `Check the vowel ${placeName(i, t.length)}. You wrote "${a[i]}". Say the word slowly and listen to that vowel sound.` };
      }
      return { correct: false, reason: 'wrong_letter', position: i, text: `One letter is not right yet ${placeName(i, t.length)}. You wrote "${a[i]}". Listen for that sound again.` };
    }
    return { correct: false, reason: 'wrong_letter', text: `${t.length - diffs.length} of the ${t.length} letters are in the right place. Say the word slowly and check each sound.` };
  }

  if (a.length === t.length - 1) {
    for (let i = 0; i < t.length; i++) {
      if (t.slice(0, i) + t.slice(i + 1) === a) {
        return { correct: false, reason: 'missing_letter', position: i, text: `You left a letter out ${placeName(i, t.length)}. The word has ${t.length} letters and you wrote ${a.length}.` };
      }
    }
  }
  if (a.length === t.length + 1) {
    for (let i = 0; i < a.length; i++) {
      if (a.slice(0, i) + a.slice(i + 1) === t) {
        return { correct: false, reason: 'extra_letter', position: i, text: `You have one letter too many ${placeName(i, a.length)}. The word has ${t.length} letters.` };
      }
    }
  }
  if (a.length < t.length) return { correct: false, reason: 'missing_letter', text: `The word has ${t.length} letters, and you wrote ${a.length}. A few letters are missing.` };
  return { correct: false, reason: 'extra_letter', text: `The word has ${t.length} letters, and you wrote ${a.length}. There are a few letters too many.` };
}

// ----------------------------------------------------------- comprehension

const ABBREVIATIONS = ['Mr.', 'Mrs.', 'Ms.', 'Dr.'];

/** Split a passage into sentences (it knows Mr., Mrs., Ms. and Dr.). */
export function splitSentences(text: string): string[] {
  let t = text.replace(/\s+/g, ' ').trim();
  ABBREVIATIONS.forEach((ab, i) => (t = t.split(ab).join(`${ab.slice(0, -1)}\u0001${i}`)));
  const parts = t.match(/[^.!?]+[.!?]+["')]*|[^.!?]+$/g) ?? [];
  return parts.map((p) => p.trim().replace(/\u0001(\d)/g, (_m, i) => ABBREVIATIONS[Number(i)].slice(-1))).filter(Boolean);
}

export function passagesFor(band: AgeBand, level?: number): Passage[] {
  return data.passages.filter((p) => p.bands.includes(band) && (level === undefined || p.level === level));
}

/** Pick a passage at this level, preferring ones the child has not read yet. */
export function pickPassage(band: AgeBand, level: number, r: Rand = Math.random, seen: string[] = []): Passage {
  const L = Math.max(1, Math.min(READING_MAX_LEVEL.comprehension, level));
  const all = passagesFor(band, L);
  const pool = all.length ? all : passagesFor(band);
  const fresh = pool.filter((p) => !seen.includes(p.id));
  const from = fresh.length ? fresh : pool;
  return from[int(r, 0, from.length - 1)];
}

export interface AnswerFeedback {
  correct: boolean;
  reason?: MistakeReason;
  text: string;
}

/** Feedback that points the child back to the evidence in the text. */
export function answerFeedback(passage: Passage, qIndex: number, chosen: number): AnswerFeedback {
  const q = passage.questions[qIndex];
  const sentences = splitSentences(passage.text);
  const n = q.evidence + 1;
  const line = sentences[q.evidence];
  if (chosen === q.answer) return { correct: true, text: `Yes! The clue is in sentence ${n}.` };
  if (q.kind === 'inference') {
    return { correct: false, reason: 'inference_gap', text: `This one is not stated word for word. Reread sentence ${n} and think about what it tells you: "${line}"` };
  }
  if (q.kind === 'vocab') {
    return { correct: false, reason: 'wrong_meaning', text: `Use the words around it to work out the meaning. Reread sentence ${n}: "${line}"` };
  }
  return { correct: false, reason: 'misread_detail', text: `Look again at sentence ${n}: "${line}"` };
}

/** Hints for a comprehension question: strategy, then where to look. Never the answer. */
export function comprehensionHints(passage: Passage, qIndex: number): string[] {
  const q = passage.questions[qIndex];
  return [
    q.kind === 'inference' ? 'Think about what the text hints at, even if it does not say it directly.' : q.kind === 'vocab' ? 'Look at the words around it for clues to its meaning.' : 'The answer is written in the text. Skim for the key words in the question.',
    `The clue is in sentence ${q.evidence + 1}.`,
    'Read that sentence slowly, then check each choice against it.',
  ];
}

// -------------------------------------------------------- tricky items for parents

/** Plain-language description of a curated "tricky item" key, or null for keys that are not shown. */
export function describeTrouble(key: string): string | null {
  const i = key.indexOf(':');
  if (i < 0) return null;
  const kind = key.slice(0, i);
  const v = key.slice(i + 1);
  switch (kind) {
    case 'spell':
      return `spelling “${v}”`;
    case 'word':
      return `the sight word “${v}”`;
    case 'sound':
      return `the “${v}” sound at the start of a word`;
    case 'rhyme':
      return `rhymes that end in “-${v}”`;
    case 'vowel':
      return `long and short “${v}” sounds`;
    case 'syllables':
      return `counting the syllables in “${v}”`;
    case 'prefix':
      return `the prefix “${v}”`;
    case 'suffix':
      return `the suffix “${v}”`;
    case 'root':
      return `the word root “${v}”`;
    default:
      return null;
  }
}

/** The curated items the child misses most, most often first. */
export function troubleList(trouble: Record<string, number> | undefined, limit = 6): { key: string; label: string; count: number }[] {
  return Object.entries(trouble ?? {})
    .filter(([, n]) => n > 0)
    .map(([key, count]) => ({ key, label: describeTrouble(key), count }))
    .filter((t): t is { key: string; label: string; count: number } => t.label !== null)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, limit);
}
