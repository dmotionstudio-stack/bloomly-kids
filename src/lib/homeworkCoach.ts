/**
 * Homework Helper coaching engine (curated, on-device).
 *
 * A session walks the child through five steps: Understand, Plan, Try, Check,
 * Explain. At each step the coach asks a guiding question. It can CHECK the
 * child's own answer in every subject (math, grammar, science, geography,
 * spelling), name the exact slip ("I see you added, but the sign is −"), and
 * give three hints that coach the strategy but never state the answer.
 *
 * A guard (`leaksAnswer`) refuses any reply that contains the answer, and the
 * normal safety pipeline (input filter, output check) still wraps every turn.
 *
 * Parents only ever see CONCEPTS from a closed list (`CONCEPT_LABELS`), counts
 * and slip types; never what the child typed. Concept keys deliberately never
 * include child text (no words, no places, no numbers).
 */
import hw from '../content/homework.json';
import type { AgeBand } from '../safety/types';
import {
  fixSentence,
  pastRule,
  pastTenseOf,
  pluralOf,
  pluralRule,
  POS_DEFINITION,
  POS_PLAIN,
  posOf,
  sentenceSlip,
  syllableChunks,
  tokenize,
  wordsWithPos,
  type POS,
} from './grammar';
import type { MistakeReason } from './mistakeLabels';
import { diagnoseSpelling, spellingPattern } from './reading';

// ------------------------------------------------------------------ types

export type Subject = 'math' | 'grammar' | 'science' | 'geography' | 'reading & spelling' | 'other';

/** The closed list of things a parent may see. Never contains anything the child typed. */
export const CONCEPT_LABELS = {
  'math:addition': 'adding',
  'math:subtraction': 'taking away',
  'math:multiplication': 'times and groups',
  'math:division': 'sharing equally',
  'math:word-problem': 'math word problems',
  'grammar:parts-of-speech': 'nouns, verbs and describing words',
  'grammar:plurals': 'making plurals',
  'grammar:past-tense': 'past tense verbs',
  'grammar:capitals-punctuation': 'capital letters and end marks',
  'science:water-cycle': 'the water cycle',
  'science:photosynthesis': 'how plants make food',
  'science:states-of-matter': 'solids, liquids and gases',
  'science:gravity': 'gravity',
  'science:seasons': 'the seasons',
  'science:food-chain': 'food chains',
  'science:magnets': 'magnets',
  'science:moon-phases': 'phases of the Moon',
  'geography:capitals': 'capital cities',
  'geography:continents': 'continents and where places are',
  'spelling:words': 'spelling a tricky word',
  'reading:strategies': 'understanding what they read',
  'general:problem-solving': 'working out a problem step by step',
} as const;

export type ConceptKey = keyof typeof CONCEPT_LABELS;

export const SUBJECT_OF: Record<string, Subject> = { math: 'math', grammar: 'grammar', science: 'science', geography: 'geography', spelling: 'reading & spelling', reading: 'reading & spelling', general: 'other' };

export const STEP_NAMES = ['Understand', 'Plan', 'Try', 'Check', 'Explain'] as const;

interface GeoItem {
  place: string;
  capital: string;
  continent: string;
  capitalClues: string[];
  continentClues: string[];
}
interface ScienceIdea {
  id: string;
  any: string[];
  praise: string;
  nudge: string;
}
interface ScienceCard {
  id: string;
  title: string;
  match: string[];
  questions: string[];
  need: number;
  ideas: ScienceIdea[];
  misconceptions: { any: string[]; nudge: string }[];
  hints: string[];
}
const SCIENCE = hw.science as ScienceCard[];
const GEO = hw.geography as GeoItem[];

export type MathOp = '+' | '-' | '×' | '÷';

export type Task =
  | { kind: 'math'; op: MathOp; a: number; b: number }
  | { kind: 'wordproblem'; numbers: number[] }
  | { kind: 'pos'; pos: POS; sentence: string; answers: string[] }
  | { kind: 'plural'; word: string }
  | { kind: 'past'; word: string }
  | { kind: 'fix'; sentence: string }
  | { kind: 'science'; id: string }
  | { kind: 'geo'; place: string; ask: 'capital' | 'continent' }
  | { kind: 'spell'; word: string }
  | { kind: 'open'; reading: boolean };

export interface CoachSession {
  subject: Subject;
  concept: ConceptKey;
  /** What the child typed to start. Kept in memory only; never stored or synced. */
  problem: string;
  band: AgeBand;
  task: Task;
  /** 0..4 into STEP_NAMES. */
  step: number;
  /** Hints given so far (0..3). */
  hintLevel: number;
  /** Wrong tries so far. */
  attempts: number;
  /** Science: idea ids the child has covered. */
  ideas: string[];
  solved: boolean;
  done: boolean;
  /** Slip types made, for the parent report. */
  reasons: string[];
}

export interface CoachReply {
  text: string;
  stepLabel: string;
  session: CoachSession;
  /** True/false when the child's answer was checked; undefined otherwise. */
  correct?: boolean;
  reason?: MistakeReason;
  /** The child has tried a lot and a grown-up should look at this one together. */
  needsAdult?: boolean;
}

// ---------------------------------------------------------- small helpers

const y = (band: AgeBand, young: string, older: string) => (band === '4-7' ? young : older);

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

/** Whole-word, case-insensitive. */
export function mentions(text: string, word: string): boolean {
  const w = norm(word);
  if (!w) return false;
  return ` ${norm(text)} `.includes(` ${w} `);
}

const NO_IDEA = /^(i\s*)?(don'?t|do not|dont)\s+know|^idk\b|^no idea|^help\b|^i'?m stuck|^stuck\b|^not sure|^i can'?t|^cant\b/i;

export const stepLabel = (step: number) => `Step ${step + 1} of 5 · ${STEP_NAMES[Math.min(step, 4)]}`;

function reply(session: CoachSession, text: string, extra: Partial<CoachReply> = {}): CoachReply {
  return { text: guard(text, session), stepLabel: stepLabel(session.step), session, ...extra };
}

// ----------------------------------------------------------- detection

const MATH_RE = /(\d+)\s*(\+|plus|add|-|−|minus|take away|x|\*|×|times|÷|\/|divided by)\s*(\d+)/i;

export function parseMath(text: string): Extract<Task, { kind: 'math' }> | null {
  const m = text.toLowerCase().match(MATH_RE);
  if (!m) return null;
  const t = m[2];
  const op: MathOp = ['+', 'plus', 'add'].includes(t) ? '+' : ['-', '−', 'minus', 'take away'].includes(t) ? '-' : ['x', '*', '×', 'times'].includes(t) ? '×' : '÷';
  return { kind: 'math', op, a: Number(m[1]), b: Number(m[3]) };
}

export function solveMath(t: { op: MathOp; a: number; b: number }): number {
  switch (t.op) {
    case '+':
      return t.a + t.b;
    case '-':
      return t.a - t.b;
    case '×':
      return t.a * t.b;
    case '÷':
      return t.b === 0 ? NaN : t.a / t.b;
  }
}

const MATH_CONCEPT: Record<MathOp, ConceptKey> = { '+': 'math:addition', '-': 'math:subtraction', '×': 'math:multiplication', '÷': 'math:division' };

function findGeo(text: string): GeoItem | null {
  const t = ` ${norm(text)} `.replace(/ england | britain | uk /g, ' united kingdom ');
  return GEO.find((g) => t.includes(` ${norm(g.place)} `)) ?? null;
}

/** Work out what kind of help is wanted. Returns the task plus the curated concept (never child text). */
export function detect(text: string): { subject: Subject; concept: ConceptKey; task: Task } {
  const lower = text.toLowerCase();

  const math = parseMath(text);
  if (math) return { subject: 'math', concept: MATH_CONCEPT[math.op], task: math };

  // geography: capital of X / what continent is X in / where is X
  const geo = findGeo(text);
  if (geo && /capital/.test(lower)) return { subject: 'geography', concept: 'geography:capitals', task: { kind: 'geo', place: geo.place, ask: 'capital' } };
  if (geo && /continent|where is|where are|which part of the world|located/.test(lower)) return { subject: 'geography', concept: 'geography:continents', task: { kind: 'geo', place: geo.place, ask: 'continent' } };
  if (/capital of|capital city|what continent|which continent|where is .* located/.test(lower)) {
    return { subject: 'geography', concept: /capital/.test(lower) ? 'geography:capitals' : 'geography:continents', task: { kind: 'open', reading: false } };
  }

  // grammar
  const plural = lower.match(/plural (?:of|form of)(?: the word)?\s*["“'(]?([a-z]+)/);
  if (plural) return { subject: 'grammar', concept: 'grammar:plurals', task: { kind: 'plural', word: plural[1] } };
  const past = lower.match(/past(?: tense)? (?:of|form of)(?: the verb| the word)?\s*["“'(]?([a-z]+)/);
  if (past) return { subject: 'grammar', concept: 'grammar:past-tense', task: { kind: 'past', word: past[1] } };
  const posAsk = text.match(/\b(noun|verb|adjective|adverb|pronoun)s?\b/i);
  if (posAsk) {
    const quoted = text.match(/["“'‘]([^"”’]{6,})["”’]/) ?? text.match(/(?:in|of|from)[:\s]+(?:the sentence[:\s]+)?(.{8,})$/i);
    const sentence = (quoted?.[1] ?? '').trim();
    const pos = posAsk[1].toLowerCase() as POS;
    const answers = sentence ? wordsWithPos(sentence, pos) : [];
    if (sentence && answers.length) return { subject: 'grammar', concept: 'grammar:parts-of-speech', task: { kind: 'pos', pos, sentence, answers } };
    return { subject: 'grammar', concept: 'grammar:parts-of-speech', task: { kind: 'open', reading: false } };
  }
  const fix = text.match(/(?:fix|correct|punctuate|capitali[sz]e|edit)[^:"“]*[:"“]\s*(.{6,})$/i);
  if (fix) return { subject: 'grammar', concept: 'grammar:capitals-punctuation', task: { kind: 'fix', sentence: fix[1].replace(/["”]+$/, '').trim() } };
  if (/capital letter|punctuation|end mark|full stop|period at the end/.test(lower)) return { subject: 'grammar', concept: 'grammar:capitals-punctuation', task: { kind: 'open', reading: false } };

  // spelling
  const spell = lower.match(/\bspell(?:ing)?\b(?: of| the word| for)?\s*["“'(]?([a-z]{3,20})/);
  if (spell && !['it', 'the', 'this', 'that', 'word', 'words', 'my', 'me', 'a'].includes(spell[1])) {
    return { subject: 'reading & spelling', concept: 'spelling:words', task: { kind: 'spell', word: spell[1] } };
  }

  // science
  const card = SCIENCE.find((c) => c.match.some((m) => lower.includes(m)));
  if (card) return { subject: 'science', concept: `science:${card.id}` as ConceptKey, task: { kind: 'science', id: card.id } };

  // math word problem: numbers inside a story
  const numbers = (lower.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  if (numbers.length >= 1 && lower.split(/\s+/).length >= 6) return { subject: 'math', concept: 'math:word-problem', task: { kind: 'wordproblem', numbers } };

  if (/main idea|summar|what does .* mean|theme|character|passage|paragraph|read(ing)?\b|story|poem/.test(lower)) {
    return { subject: 'reading & spelling', concept: 'reading:strategies', task: { kind: 'open', reading: true } };
  }
  if (/\bscience\b|experiment|animal|planet|plant|weather|energy/.test(lower)) return { subject: 'science', concept: 'general:problem-solving', task: { kind: 'open', reading: false } };
  return { subject: 'other', concept: 'general:problem-solving', task: { kind: 'open', reading: false } };
}

/** The curated answers the coach must never state (used by the guard and by tests). */
export function expectedAnswers(task: Task): string[] {
  switch (task.kind) {
    case 'math': {
      const v = solveMath(task);
      return Number.isFinite(v) ? [String(v)] : [];
    }
    case 'pos':
      return task.answers;
    case 'plural':
      return [pluralOf(task.word)];
    case 'past':
      return [pastTenseOf(task.word)];
    case 'fix':
      return [fixSentence(task.sentence)];
    case 'spell':
      return [task.word];
    case 'geo': {
      const g = GEO.find((x) => x.place === task.place)!;
      return task.ask === 'capital' ? [g.capital] : [g.continent];
    }
    default:
      return [];
  }
}

/** True if the reply states an answer the child did not already see or type. */
export function leaksAnswer(text: string, task: Task, problem: string, childText = ''): boolean {
  return expectedAnswers(task).some((a) => {
    if (mentions(problem, a) || mentions(childText, a)) return false; // already in the question or typed by the child
    return mentions(text, a);
  });
}

function guard(text: string, session: CoachSession): string {
  if (!leaksAnswer(text, session.task, session.problem, '')) return text;
  return y(session.band, 'Let us look at one small step. What is the very first thing you notice?', 'Let us slow down and look at one small step. What is the first thing you notice, and what could you try next?');
}

// ------------------------------------------------------------ hints

function example(options: string[], task: Task): string {
  const answers = expectedAnswers(task);
  const clean = options.find((o) => !answers.some((a) => mentions(o, a)));
  return clean ?? 'Try a much smaller version of the same kind of problem first, and notice the pattern.';
}

function mathHints(t: Extract<Task, { kind: 'math' }>, band: AgeBand): string[] {
  const { op, a, b } = t;
  const task: Task = t;
  switch (op) {
    case '+':
      return [
        'Adding means putting groups together. What do you have, and how many more are you adding?',
        a >= 10 && b >= 10 ? 'Split each number into tens and ones. Add the tens, add the ones, then put them together.' : `Try starting at ${Math.max(a, b)} and counting on ${Math.min(a, b)} more. Use your fingers to keep track!`,
        example(['Here is a different one: 4 + 3. Start at 4 and count on three: 5, 6, 7. Now do the same with your numbers.', 'Here is a different one: 2 + 6. Start at 6 and count on two. Now do the same with your numbers.', 'Here is a different one: 5 + 1. Start at 5 and count on one. Now try yours.'], task),
      ];
    case '-':
      return [
        'Taking away makes the number smaller. What do you start with, and how many go away?',
        `Try starting at ${a} and counting back ${b}. You can draw ${a} dots and cross some out, or use a number line.`,
        example(['Here is a different one: 7 − 3. Start at 7 and hop back: 6, 5, 4. Now do the same with your numbers.', 'Here is a different one: 9 − 2. Start at 9 and hop back two. Now try yours.', 'Here is a different one: 6 − 1. Start at 6 and hop back one. Now try yours.'], task),
      ];
    case '×':
      return [
        `${a} × ${b} means ${a} groups of ${b}. Can you picture the groups?`,
        `Try skip-counting by ${b}, ${a} times. Keep track of the jumps on your fingers.`,
        example(['Here is a different one: 3 × 4 is 3 groups of 4: count 4, 8, 12. Now do the same with your numbers.', 'Here is a different one: 2 × 5 is 2 groups of 5: count 5, 10. Now try yours.'], task),
      ];
    case '÷':
      return [
        'Dividing means sharing equally. How many things are there in all, and how many groups?',
        `Ask yourself: ${b} times what number gives ${a}? You can also deal ${a} things into ${b} groups, one at a time.`,
        example(['Here is a different one: 8 ÷ 2. Two times what makes 8? Now ask the same about your numbers.', 'Here is a different one: 6 ÷ 3. Three times what makes 6? Now try yours.'], task),
      ];
  }
  void band;
  return [];
}

function plainRuleHint(kind: 'plural' | 'past', word: string): string {
  if (kind === 'plural') {
    const rule = pluralRule(word);
    if (rule === 'es') return `Look at how "${word}" ends. Words that end like that need a bigger ending than just -s so we can say them.`;
    if (rule === 'ies') return `"${word}" ends in a consonant and then y. Words like that change their ending before the plural ending is added.`;
    if (rule === 'oes') return `Some words that end in o need -es. Say "${word}" and its plural out loud: which ending sounds right?`;
    if (rule === 'irregular') return `"${word}" is a special word. It does not follow the usual rule. How do you say it when there is more than one?`;
    return `Many words just add one letter to mean more than one. Does "${word}" need anything special?`;
  }
  const rule = pastRule(word);
  if (rule === 'irregular') return `"${word}" is a special verb. It changes its spelling, not just its ending. How do you say it when it already happened?`;
  if (rule === 'd') return `"${word}" already ends in e. What small ending do verbs like that need for past tense?`;
  if (rule === 'ied') return `"${word}" ends in a consonant and y. Verbs like that change their ending before the past tense ending is added.`;
  if (rule === 'double') return `"${word}" is a short word with one vowel. Short words like that often double their last letter before -ed.`;
  return `Past tense tells what already happened. Most verbs just add an ending. What ending could "${word}" take?`;
}

function hintsFor(s: CoachSession): string[] {
  const t = s.task;
  switch (t.kind) {
    case 'math':
      return mathHints(t, s.band);
    case 'wordproblem':
      return [
        'Read the story again and tell it in your own words.',
        `The numbers in the story are ${t.numbers.join(' and ')}. Which words tell you what to do with them? "More" and "in all" go together with adding; "left" and "gives away" go with taking away; "each" and "groups" go with times or sharing.`,
        'Draw a quick picture of the story, or act it out with small objects. Then say what you did.',
      ];
    case 'pos': {
      const others = tokenize(t.sentence).filter((w) => !t.answers.includes(w));
      const pool = [...t.answers, ...others.slice(0, 2)].sort();
      return [POS_DEFINITION[t.pos], `Read the sentence slowly. Point at the words one by one and ask: does this one ${t.pos === 'verb' ? 'show an action' : t.pos === 'noun' ? 'name a person, animal, place or thing' : t.pos === 'adjective' ? 'describe something' : t.pos === 'adverb' ? 'tell how, when or where' : 'take the place of a noun'}?`, `Here are some words to think about: ${pool.join(', ')}. Which one fits what a ${t.pos} does?`];
    }
    case 'plural':
      return [
        'Making a plural means the word names more than one. Say your word out loud, then say it with "two" in front.',
        plainRuleHint('plural', t.word),
        example(['Here is a different one: one box, two boxes (a word ending in x needs -es). Now try yours.', 'Here is a different one: one cat, two cats (just add -s). Now try yours.', 'Here is a different one: one baby, two babies (the y changes). Now try yours.'], t),
      ];
    case 'past':
      return [
        'Past tense tells about something that already happened. Say "Yesterday I ..." and your verb.',
        plainRuleHint('past', t.word),
        example(['Here is a different one: walk becomes walked (just add -ed). Now try yours.', 'Here is a different one: bake becomes baked (it already ends in e). Now try yours.', 'Here is a different one: go becomes went (a special verb). Now try yours.'], t),
      ];
    case 'fix':
      return [
        'A sentence needs a clear beginning and a clear end.',
        'Check three things: the first letter, the word "I", and the mark at the very end.',
        'Read it out loud. Where does your voice go up or stop? That is where the end mark goes.',
      ];
    case 'science': {
      const card = SCIENCE.find((c) => c.id === t.id)!;
      return card.hints;
    }
    case 'geo': {
      const g = GEO.find((x) => x.place === t.place)!;
      const clues = t.ask === 'capital' ? g.capitalClues : g.continentClues;
      return [`Here is a first clue: ${clues[0]}`, `Another clue: ${clues[1]}`, `One more clue: ${clues[2]}`];
    }
    case 'spell': {
      const beats = syllableChunks(t.word).length;
      return [
        `Say the word slowly and clap the beats. It has ${beats} beat${beats === 1 ? '' : 's'}.`,
        `Here is the shape of the word: ${spellingPattern(t.word, 1)}. Listen for the sounds in between.`,
        `Here is more of the shape: ${spellingPattern(t.word, 2)}. Which sounds could fit the blanks? Write it and I will help you check.`,
      ];
    }
    case 'open':
      return t.reading
        ? ['Reread the part you are working on slowly and underline the key words.', 'Ask: who or what is this about, and what happens?', 'Try telling it in one sentence, as if to a friend.']
        : ['Break it into smaller parts: what do you know, and what do you need to find out?', 'Try an easier version of the problem first.', 'Draw it, list it, or act it out. Which would help most here?'];
  }
}

// ------------------------------------------------------- step questions

function understandQ(s: CoachSession): string {
  const { task: t, band } = s;
  switch (t.kind) {
    case 'math':
      return y(band, `Let's look at it together: ${t.a} ${t.op} ${t.b}. What is it asking you to do?`, `Let's start with the question. In your own words, what is "${t.a} ${t.op} ${t.b}" asking you to find?`);
    case 'wordproblem':
      return y(band, 'Read the story again. What is the question asking you to find out?', 'Read the problem again. What is the question asking, and which information do you really need?');
    case 'pos':
      return y(band, `Let's read the sentence slowly. What do you remember about ${t.pos}s?`, `Read the sentence slowly. Before we look for the ${t.pos}, what do you already know about what a ${t.pos} is or does?`);
    case 'plural':
      return `You want the word to mean more than one. What do you usually do to a word to say that?`;
    case 'past':
      return `You want to say it already happened. What do you usually change to talk about the past?`;
    case 'fix':
      return y(band, 'Read the sentence out loud. What does a sentence need at the start and at the end?', 'Read it out loud. What does a finished sentence need at the beginning and at the end?');
    case 'science': {
      const card = SCIENCE.find((c) => c.id === t.id)!;
      return y(band, `Let's think like scientists about ${card.title}. What do you already know?`, `Let's think like scientists about ${card.title}. What do you already know, and what are you wondering about?`);
    }
    case 'geo':
      return y(band, `Let's think about ${t.place}. What do you already know about it?`, `What do you already know about ${t.place}? Any clue, like its neighbors, its oceans or something famous there?`);
    case 'spell':
      return y(band, `Let's work on this word together. Say it slowly. How many beats do you hear?`, `Let's work this word out together. Say it slowly and clap the beats. How many do you hear?`);
    case 'open':
      return y(band, 'Tell me what the question is asking, in your own words.', 'In your own words, what is the question asking you to find out or do?');
  }
}

function planQ(s: CoachSession): string {
  const { task: t, band } = s;
  switch (t.kind) {
    case 'math':
      return y(band, 'What could help you? Your fingers, blocks, a drawing, or a number line?', 'What strategy could you use? Counting on or back, drawing it, splitting into tens and ones, or something else?');
    case 'wordproblem':
      return `The numbers in the story are ${t.numbers.join(' and ')}. Which words tell you what to do with them?`;
    case 'pos':
      return `Read the sentence again. Which words might be ${t.pos}s? Pick your best guess.`;
    case 'plural':
      return `Look at the ending of "${t.word}". Does anything about it make it special?`;
    case 'past':
      return `Say "${t.word}" and then say "Yesterday I ..." with it. What changes?`;
    case 'fix':
      return 'Check the first letter, the word "I", and the last mark. Which one needs fixing?';
    case 'science': {
      const card = SCIENCE.find((c) => c.id === t.id)!;
      return card.questions[0];
    }
    case 'geo':
      return t.ask === 'capital' ? 'Is there a big city you have heard of there? What helps you remember it?' : 'Which part of the world do you think it is in? What makes you think so?';
    case 'spell':
      return 'What sounds do you hear at the start, in the middle and at the end?';
    case 'open':
      return 'What do you already know that could help? What could you try first?';
  }
}

const tryQ = (band: AgeBand) => y(band, 'Give it a try! Tell me your answer. A guess is okay.', 'Give it a try. Tell me your answer, even if you are not sure. A guess helps us find the next step.');

function exploreScience(s: CoachSession, text: string): CoachReply {
  const card = SCIENCE.find((c) => c.id === (s.task as Extract<Task, { kind: 'science' }>).id)!;
  const lower = text.toLowerCase();
  const miss = card.misconceptions.find((m) => m.any.some((k) => lower.includes(k)));
  if (miss) {
    return reply({ ...s, attempts: s.attempts + 1, reasons: [...s.reasons, 'misconception'] }, miss.nudge, { correct: false, reason: 'misconception' });
  }
  const covered = [...s.ideas];
  const newly: ScienceIdea[] = [];
  for (const idea of card.ideas) {
    if (!covered.includes(idea.id) && idea.any.some((k) => lower.includes(k))) {
      covered.push(idea.id);
      newly.push(idea);
    }
  }
  const next: CoachSession = { ...s, ideas: covered };
  const praise = newly.map((i) => i.praise).join(' ');
  if (covered.length >= card.need) {
    return reply({ ...next, solved: true, step: 4 }, `${praise} You worked out the key ideas yourself! How would you explain ${card.title} to a friend in one or two sentences?`.trim(), { correct: true });
  }
  const todo = card.ideas.find((i) => !covered.includes(i.id));
  const nextStep = Math.max(s.step, 2);
  if (newly.length) return reply({ ...next, step: nextStep }, `${praise} ${todo ? todo.nudge : ''}`.trim(), { correct: true });
  return reply({ ...next, step: nextStep, attempts: s.attempts + 1 }, todo ? todo.nudge : card.questions[Math.min(2, covered.length)], { correct: false });
}

// ---------------------------------------------------------- checking

type Verdict = { verdict: 'correct' | 'wrong' | 'unsure'; reason?: MistakeReason; text?: string };

const ones = (n: number) => n % 10;
const swapDigits = (n: number) => Number(String(n).split('').reverse().join(''));

export function checkMath(t: Extract<Task, { kind: 'math' }>, n: number): Verdict {
  const { op, a, b } = t;
  const ans = solveMath(t);
  if (n === ans) return { verdict: 'correct' };
  const near = Math.abs(n - ans) === 1;
  const off1: Verdict = { verdict: 'wrong', reason: 'off_by_one', text: "You are very close! Count again slowly, and check you did not count the number you started on twice." };
  if (op === '+') {
    if (a !== b && n === Math.abs(a - b)) return { verdict: 'wrong', reason: 'subtracted_instead', text: `I see you took ${Math.min(a, b)} away from ${Math.max(a, b)}. Look at the sign: it is +. What does a plus sign ask you to do?` };
    if (a >= 10 && b >= 10 && ones(a) + ones(b) >= 10 && n === ans - 10) return { verdict: 'wrong', reason: 'forgot_regroup', text: 'Check the ones: they add up to 10 or more. What happens to the extra ten?' };
    if (ans >= 10 && swapDigits(ans) !== ans && n === swapDigits(ans)) return { verdict: 'wrong', reason: 'swapped_digits', text: 'You have the right digits, but check which one is the tens and which one is the ones.' };
    if (near) return off1;
  }
  if (op === '-') {
    if (n === a + b) return { verdict: 'wrong', reason: 'added_instead', text: `I see you added ${a} and ${b}. Look at the sign: it is −. What does it ask you to do? Should the answer be bigger or smaller than ${a}?` };
    if (a >= 10 && ones(a) < ones(b) && n === (Math.floor(a / 10) - Math.floor(b / 10)) * 10 + (ones(b) - ones(a))) return { verdict: 'wrong', reason: 'forgot_regroup', text: `The ones do not fit: ${ones(a)} is smaller than ${ones(b)}. What can you do with a ten to help?` };
    if (near) return off1;
  }
  if (op === '×') {
    if (n === a + b) return { verdict: 'wrong', reason: 'added_instead', text: 'I see you added the numbers. The sign is ×, which means groups of. How many groups are there, and how big is each group?' };
    if ([a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b].includes(n)) return { verdict: 'wrong', reason: 'neighbor_fact', text: 'That is a neighbour fact. Check how many groups you are counting, and how many are in each group.' };
  }
  if (op === '÷') {
    if (n === a * b) return { verdict: 'wrong', reason: 'multiplied_instead', text: `I see you multiplied. Dividing means sharing equally: should each share be bigger or smaller than ${a}?` };
    if (n === a - b) return { verdict: 'wrong', reason: 'subtracted_instead', text: `I see you took ${b} away. The sign is ÷, so we are sharing ${a} equally into ${b} groups.` };
    if (near) return off1;
  }
  return { verdict: 'wrong', reason: 'guess', text: `You got ${n}. Let us check it together: how did you get it, step by step?` };
}

function checkPos(t: Extract<Task, { kind: 'pos' }>, text: string): Verdict {
  const sentenceWords = tokenize(t.sentence);
  const guesses = tokenize(text).filter((w) => sentenceWords.includes(w));
  const all = tokenize(text);
  const used = guesses.length ? guesses : all.slice(-1);
  if (used.some((g) => t.answers.includes(g))) return { verdict: 'correct' };
  const g = used[used.length - 1];
  if (!g) return { verdict: 'unsure', text: 'Point to one word in the sentence and tell me which one you think it is.' };
  if (!sentenceWords.includes(g)) return { verdict: 'wrong', reason: 'guess', text: `Look for a word that is in the sentence. Which word in "${t.sentence}" do you think is the ${t.pos}?` };
  const tags = posOf(g);
  if (!tags.length) return { verdict: 'unsure', text: `Hmm, I am not sure about "${g}". Does it ${t.pos === 'verb' ? 'show an action' : 'do the job of a ' + t.pos}? Tell me why you think so.` };
  const other = tags[0];
  return { verdict: 'wrong', reason: 'wrong_part_of_speech', text: `Good thinking: "${g}" ${POS_PLAIN[other]}. ${POS_DEFINITION[t.pos]} Which other word does that job?` };
}

function lastWord(text: string): string {
  return (text.toLowerCase().match(/[a-z']+/g) ?? []).pop() ?? '';
}

function checkWordForm(kind: 'plural' | 'past', word: string, text: string): Verdict {
  const guess = lastWord(text);
  const right = kind === 'plural' ? pluralOf(word) : pastTenseOf(word);
  if (guess === right) return { verdict: 'correct' };
  if (!guess) return { verdict: 'unsure', text: 'Write your answer as one word and we will check it.' };
  const rule = kind === 'plural' ? pluralRule(word) : pastRule(word);
  if (kind === 'plural') {
    if (guess === `${word}s` && rule !== 's') return { verdict: 'wrong', reason: 'wrong_ending', text: rule === 'irregular' ? `Adding -s is the usual rule, but "${word}" is a special word. How do we say it for more than one?` : `Adding just -s is the usual rule, but look at how "${word}" ends. Does that ending need something different?` };
    if (guess === `${word}es` && rule === 's') return { verdict: 'wrong', reason: 'wrong_ending', text: `-es is for words that end in certain letters. Does "${word}" end that way? Try the simplest ending first.` };
    if (guess === `${word.slice(0, -1)}ies` && rule !== 'ies') return { verdict: 'wrong', reason: 'wrong_ending', text: `Changing y to i only happens after a consonant. Look again at how "${word}" ends.` };
    return { verdict: 'wrong', reason: 'wrong_ending', text: `Say "two ${guess}" out loud. Does it sound right? Check the ending against the rule for words like "${word}".` };
  }
  if (guess === `${word}ed` && rule !== 'ed') return { verdict: 'wrong', reason: 'wrong_ending', text: rule === 'irregular' ? `Adding -ed is the usual rule, but "${word}" is a special verb. How do you say it when it already happened?` : `Adding just -ed is the usual rule, but look at how "${word}" ends and how short it is. Does it need a change first?` };
  return { verdict: 'wrong', reason: 'wrong_ending', text: `Say "Yesterday I ${guess}". Does it sound right? Check the ending against the rule for verbs like "${word}".` };
}

function checkFix(t: Extract<Task, { kind: 'fix' }>, text: string): Verdict {
  const slip = sentenceSlip(text, t.sentence);
  if (slip === null) return { verdict: 'correct' };
  if (slip === 'missing_capital') return { verdict: 'wrong', reason: 'missing_capital' as MistakeReason, text: 'Look at the very first letter of your sentence. What do we do with the first letter of a sentence?' };
  if (slip === 'missing_punctuation') return { verdict: 'wrong', reason: 'missing_punctuation' as MistakeReason, text: 'Read it out loud. What mark tells a reader that the sentence is finished?' };
  if (slip === 'lowercase_i') return { verdict: 'wrong', reason: 'missing_capital' as MistakeReason, text: 'The word I always has a special kind of letter, wherever it is in a sentence. Can you find it?' };
  return { verdict: 'wrong', reason: 'guess', text: 'Close! Keep the same words, and check the first letter, the word I, and the end mark one by one.' };
}

const norm2 = (s: string) => norm(s).replace(/\b(the|city|of)\b/g, '').replace(/\s+/g, ' ').trim();

function checkGeo(t: Extract<Task, { kind: 'geo' }>, text: string): Verdict {
  const g = GEO.find((x) => x.place === t.place)!;
  const guess = norm2(text.replace(/^(is it|i think( it'?s)?|maybe|it'?s|its)\s*/i, ''));
  const want = norm2(t.ask === 'capital' ? g.capital : g.continent);
  const alt = want === 'brasilia' ? 'brasilia' : want;
  if (!guess) return { verdict: 'unsure', text: 'Tell me your answer in a word or two.' };
  if (guess === want || guess === alt || guess.includes(want)) return { verdict: 'correct' };
  const asNextClue = ' Let us try one more clue.';
  if (t.ask === 'capital') {
    const otherCapital = GEO.find((x) => norm2(x.capital) === guess);
    if (otherCapital) return { verdict: 'wrong', reason: 'wrong_place', text: `${otherCapital.capital} is a real capital, but it belongs to a different country. Think about where ${t.place} is.${asNextClue}` };
    if (GEO.some((x) => norm2(x.continent) === guess)) return { verdict: 'wrong', reason: 'wrong_place', text: `That is a continent. We are looking for a city.${asNextClue}` };
    return { verdict: 'wrong', reason: 'wrong_place', text: `Not quite. Which city might be the capital of ${t.place}?${asNextClue}` };
  }
  if (GEO.some((x) => norm2(x.capital) === guess)) return { verdict: 'wrong', reason: 'wrong_continent', text: `That is a city, and we need a whole continent. Which large part of the world is ${t.place} in?${asNextClue}` };
  return { verdict: 'wrong', reason: 'wrong_continent', text: `Not quite. Think about the neighbors and oceans around ${t.place}.${asNextClue}` };
}

function checkSpell(t: Extract<Task, { kind: 'spell' }>, text: string): Verdict {
  const res = diagnoseSpelling(lastWord(text), t.word);
  if (res.correct) return { verdict: 'correct' };
  return { verdict: 'wrong', reason: (res.reason ?? 'wrong_letter') as MistakeReason, text: res.text };
}

/** Is this text a real attempt at the task's answer (rather than a thought, a question or "I do not know")? */
function attemptOf(task: Task, text: string): string | null {
  const t = text.trim();
  switch (task.kind) {
    case 'math': {
      const m = t.match(/^(?:is it|i think(?: it'?s)?|it'?s|maybe)?\s*(-?\d+(?:\.\d+)?)\s*[.!?]*$/i);
      return m ? m[1] : null;
    }
    case 'wordproblem':
      return /^\s*-?\d+(?:\.\d+)?\s*[.!?]*$/.test(t) ? t : null;
    case 'pos':
      return tokenize(t).some((w) => tokenize(task.sentence).includes(w)) || tokenize(t).length <= 3 ? t : null;
    case 'plural':
    case 'past':
    case 'spell':
      return tokenize(t).length >= 1 && tokenize(t).length <= 4 ? t : null;
    case 'fix':
      return tokenize(t).length >= 3 ? t : null;
    case 'geo':
      return tokenize(t).length >= 1 && tokenize(t).length <= 6 ? t : null;
    default:
      return null;
  }
}

function check(task: Task, attempt: string): Verdict {
  switch (task.kind) {
    case 'math':
      return checkMath(task, Number(attempt));
    case 'pos':
      return checkPos(task, attempt);
    case 'plural':
      return checkWordForm('plural', task.word, attempt);
    case 'past':
      return checkWordForm('past', task.word, attempt);
    case 'fix':
      return checkFix(task, attempt);
    case 'geo':
      return checkGeo(task, attempt);
    case 'spell':
      return checkSpell(task, attempt);
    default:
      return { verdict: 'unsure' };
  }
}

// ------------------------------------------------------------- the session

export function startSession(text: string, band: AgeBand): CoachReply {
  const d = detect(text);
  const session: CoachSession = { subject: d.subject, concept: d.concept, problem: text, band, task: d.task, step: 0, hintLevel: 0, attempts: 0, ideas: [], solved: false, done: false, reasons: [] };
  return reply(session, understandQ(session));
}

/** Ask for the next hint. Hints coach the strategy and never state the answer. */
export function giveHint(session: CoachSession): CoachReply {
  const hints = hintsFor(session);
  const level = Math.min(session.hintLevel + 1, 3);
  const next: CoachSession = { ...session, hintLevel: level, step: Math.max(session.step, level >= 1 ? 1 : session.step) };
  const adult = next.hintLevel >= 3 && next.attempts >= 2;
  const lead = level === 3 ? "Here's a bigger hint: " : level === 2 ? 'Here is a closer hint: ' : 'Here is a hint: ';
  const text = hints[level - 1] ? `${lead}${hints[level - 1]}` : 'Let us try one small step together.';
  return reply(next, adult ? `${text} If it still feels stuck, that is okay. Show it to a grown-up or your teacher, and tell them what you tried.` : text, { needsAdult: adult });
}

const WRAP_UP = (band: AgeBand) => y(band, 'You did the thinking yourself. I am proud of you! Ready for the next one?', 'That is great thinking, and you did the work yourself. Ready for the next one?');

/** The child said something. Check it if it is an answer, otherwise move the conversation along. */
export function respond(session: CoachSession, rawText: string): CoachReply {
  const text = rawText.trim();
  const band = session.band;

  if (session.done) return reply(session, y(band, 'We finished this one! Type the next problem when you are ready.', 'We finished this one. Type the next problem when you are ready.'));

  // After a correct answer: ask for the explanation, then wrap up.
  if (session.solved) {
    if (tokenize(text).length >= 3) return reply({ ...session, done: true, step: 4 }, WRAP_UP(band));
    return reply({ ...session, step: 4 }, 'Tell me a little more: what did you do first, and then what?');
  }

  if (NO_IDEA.test(text)) return giveHint(session);

  // Science is explained in words; the coach looks for the key ideas.
  if (session.task.kind === 'science') {
    if (session.step < 2) {
      const r = exploreScience(session, text);
      return r;
    }
    return exploreScience(session, text);
  }

  const attempt = attemptOf(session.task, text);
  if (session.step >= 2 && attempt !== null) return judge(session, attempt);
  // A bare answer before the "Try" step still counts: a number for math, a single word for word tasks.
  if (session.step < 2 && attempt !== null) {
    const k = session.task;
    const bare = k.kind === 'math' ? /^\s*-?\d/.test(attempt) : k.kind === 'fix' ? tokenize(attempt).join(' ') === tokenize(k.sentence).join(' ') : tokenize(attempt).length <= (k.kind === 'geo' ? 3 : 1);
    if (bare) return judge({ ...session, step: 2 }, attempt);
  }

  // Word problems: a number cannot be checked, so ask how they got it.
  // Not an answer yet: move along the ladder with a guiding question.
  if (session.step === 0) {
    const next = { ...session, step: 1 };
    return reply(next, planQ(next));
  }
  if (session.step === 1) {
    const next = { ...session, step: 2 };
    return reply(next, tryQ(band));
  }
  // Still no answer: encourage, and offer a hint when they have not asked for one.
  const nudge = session.hintLevel === 0 ? `${tryQ(band)} Or tap the hint button if you want a clue.` : tryQ(band);
  return reply(session, nudge);
}

function judge(session: CoachSession, attempt: string): CoachReply {
  const t = session.task;
  if (t.kind === 'wordproblem') {
    // We cannot know the answer, so we ask the child to check it against the story.
    return reply({ ...session, step: 3 }, y(session.band, `You said ${attempt}. Does it make sense in the story? Read the story again and check.`, `You said ${attempt}. Reread the story: does that number make sense? How could you check it a different way?`), { correct: undefined });
  }
  const v = check(t, attempt);
  if (v.verdict === 'correct') {
    return reply({ ...session, solved: true, step: 4 }, `${y(session.band, 'Yes! You figured it out yourself!', 'Yes, that is right, and you worked it out yourself!')} How did you figure it out? Tell me your steps.`, { correct: true });
  }
  if (v.verdict === 'unsure') return reply({ ...session, step: 2 }, v.text ?? tryQ(session.band));
  const attempts = session.attempts + 1;
  const next: CoachSession = { ...session, step: 2, attempts, reasons: [...session.reasons, v.reason ?? 'guess'] };
  const adult = attempts >= 4 || (next.hintLevel >= 3 && attempts >= 2);
  const tail = adult ? ' This one is tricky, and that is okay. Show it to a grown-up or your teacher and tell them what you tried.' : attempts >= 2 && next.hintLevel < 3 ? ' Tap the hint button for a clue if you like.' : '';
  return reply(next, `${v.text ?? 'Not quite yet.'}${tail}`, { correct: false, reason: v.reason, needsAdult: adult });
}

/** What a parent may see about one finished or abandoned session. Contains no child text. */
export function summarize(session: CoachSession): { subject: Subject; concept: ConceptKey; hints: number; slips: number; solved: boolean; solvedAlone: boolean; reasons: string[] } {
  return { subject: session.subject, concept: session.concept, hints: session.hintLevel, slips: session.attempts, solved: session.solved, solvedAlone: session.solved && session.hintLevel === 0 && session.attempts === 0, reasons: session.reasons };
}
