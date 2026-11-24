/**
 * Math Gym problem generator. Runs fully on the device (no AI needed), so
 * practice is deterministic and private.
 *
 * Every wrong choice is built from a *common mistake*, and remembers which one
 * (`wrong[choice]`). That lets the app say exactly what went wrong ("You added
 * 7 + 5, but the sign says take away") instead of a generic "try again", and
 * lets parents see which mistake is most common.
 *
 * Hints are written for each problem. They coach the strategy and never state
 * the answer; the last hint uses a worked example with different numbers.
 */
import type { MathSkill } from '../safety/ageBands';
import type { AgeBand } from '../safety/types';
import { adapt, creditEffort, effortStreak, freshSkill, MAX_LEVEL, servedLevel } from './adaptive';
import type { MistakeReason } from './mistakeLabels';

// Re-exported so existing imports keep working.
export { adapt, creditEffort, effortStreak, freshSkill, MAX_LEVEL, servedLevel };

export type Visual =
  | { kind: 'blocks'; numbers: number[] }
  | { kind: 'groups'; groups: number; each: number }
  | { kind: 'numberline'; start: number; hop: number; max: number }
  | { kind: 'pizza'; slices: number; colored: number }
  | { kind: 'array'; rows: number; cols: number }
  | { kind: 'clock'; hour: number; minute: number }
  | { kind: 'coins'; values: number[] }
  | { kind: 'fractionbars'; bars: { parts: number; shaded: number }[] }
  | { kind: 'none' };

export interface Mistake {
  reason: MistakeReason;
  /** A kind sentence that names the exact mistake. */
  text: string;
}

export interface MathProblem {
  skill: MathSkill;
  level: number;
  prompt: string;
  answer: string;
  choices: string[];
  visual: Visual;
  /** Wrong choice -> the mistake it stands for (choices not listed are plain guesses). */
  wrong: Record<string, Mistake>;
  /** Three hints, easiest nudge first. None of them states the answer. */
  hints: string[];
}

type Rand = () => number;
const int = (r: Rand, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pad2 = (n: number) => String(n).padStart(2, '0');
const ones = (n: number) => n % 10;
const tens = (n: number) => Math.floor(n / 10);
const swapDigits = (n: number) => Number(String(n).split('').reverse().join(''));

/** The highest level each skill goes to (ages 4–7 stop earlier where the maths gets too abstract). */
export function skillMaxLevel(skill: MathSkill, band: AgeBand): number {
  if (band === '8-12') return MAX_LEVEL;
  const young: Partial<Record<MathSkill, number>> = { comparing: 3, fractions: 3, time: 3, money: 3, wordproblems: 3 };
  return young[skill] ?? MAX_LEVEL;
}

interface Cand {
  value: string;
  reason: MistakeReason;
  text: string;
}

function shuffle<T>(a: T[], r: Rand): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Assemble a problem: real mistakes first, then random fillers, shuffled. */
function build(
  skill: MathSkill,
  level: number,
  prompt: string,
  answer: string,
  cands: Cand[],
  nChoices: number,
  r: Rand,
  visual: Visual,
  hints: string[],
  fill: () => string,
): MathProblem {
  const wrong: Record<string, Mistake> = {};
  const seen = new Set<string>([answer]);
  for (const c of cands) {
    if (Object.keys(wrong).length >= nChoices - 1) break;
    if (seen.has(c.value)) continue;
    seen.add(c.value);
    wrong[c.value] = { reason: c.reason, text: c.text };
  }
  const extra: string[] = [];
  let guard = 0;
  while (Object.keys(wrong).length + extra.length < nChoices - 1 && guard++ < 80) {
    const v = fill();
    if (!seen.has(v)) {
      seen.add(v);
      extra.push(v);
    }
  }
  return { skill, level, prompt, answer, choices: shuffle([answer, ...Object.keys(wrong), ...extra], r), visual, wrong, hints };
}

/** Numeric helper: candidates are numbers, fillers are close to the answer. */
function num(
  skill: MathSkill,
  level: number,
  prompt: string,
  ans: number,
  cands: { v: number; reason: MistakeReason; text: string }[],
  nChoices: number,
  r: Rand,
  visual: Visual,
  hints: string[],
): MathProblem {
  return build(
    skill,
    level,
    prompt,
    String(ans),
    cands.filter((c) => c.v >= 0 && Number.isFinite(c.v)).map((c) => ({ value: String(c.v), reason: c.reason, text: c.text })),
    nChoices,
    r,
    visual,
    hints,
    () => {
      const delta = int(r, 1, Math.max(2, Math.ceil(ans * 0.3)));
      return String(Math.max(0, r() < 0.5 ? ans - delta : ans + delta));
    },
  );
}

/** A worked example for the last hint, chosen so it never contains the answer. */
function example(options: string[], answer: string): string {
  const has = (s: string) => ((s.match(/\d+(?:[.:/]\d+)?/g) ?? []) as string[]).includes(answer);
  return options.find((o) => !has(o)) ?? 'Try a smaller problem of the same kind first, using your fingers or blocks.';
}

const oneAway = (_: number) => "So close! You're just one away. Count again slowly, and check you did not count the number you started on twice.";

function generate(skill: MathSkill, level: number, nChoices: number, r: Rand, cap: number, band: AgeBand): MathProblem {
  const L = Math.max(1, Math.min(MAX_LEVEL, level));
  switch (skill) {
    case 'counting': {
      const n = int(r, 1, Math.min(cap, [5, 10, 15, 20, 30][L - 1]));
      return num(
        skill,
        L,
        'How many blocks are there?',
        n,
        [
          { v: n + 1, reason: 'off_by_one', text: oneAway(n) },
          { v: n - 1, reason: 'off_by_one', text: oneAway(n) },
        ],
        nChoices,
        r,
        { kind: 'blocks', numbers: [n] },
        ['Touch each block once so you do not count any twice.', n > 10 ? 'Count in groups of 5 or 10, then add the leftovers.' : 'Point to every block and count out loud.', example(['Try 6 blocks: 5 and 1 more.', 'Try 4 blocks: 2 and 2 more.'], String(n))],
      );
    }

    case 'addition': {
      const max = Math.min(cap, [5, 10, 20, 50, 100][L - 1]);
      const a = int(r, 1, Math.max(1, max - 1));
      const b = int(r, 1, Math.max(1, max - a));
      const ans = a + b;
      const cands: { v: number; reason: MistakeReason; text: string }[] = [];
      if (a !== b) cands.push({ v: Math.abs(a - b), reason: 'subtracted_instead', text: `You took ${Math.min(a, b)} away from ${Math.max(a, b)}. The sign is +, so we put the two groups together and the answer is bigger than both.` });
      if (a >= 10 && b >= 10 && ones(a) + ones(b) >= 10) cands.push({ v: ans - 10, reason: 'forgot_regroup', text: 'The ones add up to 10 or more, so a ten has to move over to the tens place. You may have forgotten to carry it.' });
      if (ans >= 10 && swapDigits(ans) !== ans) cands.push({ v: swapDigits(ans), reason: 'swapped_digits', text: 'You have the right digits in the wrong order. Check which one is the tens and which one is the ones.' });
      cands.push({ v: ans + 1, reason: 'off_by_one', text: oneAway(ans) }, { v: ans - 1, reason: 'off_by_one', text: oneAway(ans) });
      const visual: Visual = L <= 2 ? { kind: 'blocks', numbers: [a, b] } : { kind: 'numberline', start: a, hop: b, max: ans + 2 };
      return num(skill, L, `${a} + ${b} = ?`, ans, cands, nChoices, r, visual, [
        'Adding means putting the two groups together.',
        `Start at ${Math.max(a, b)} and count on ${Math.min(a, b)} more.`,
        example(['Try 3 + 2: start at 3, count 4, 5.', 'Try 4 + 3: start at 4, count 5, 6, 7.', 'Try 6 + 1: start at 6 and count one more.'], String(ans)),
      ]);
    }

    case 'subtraction': {
      const max = Math.min(cap, [5, 10, 20, 50, 100][L - 1]);
      const a = int(r, 2, Math.max(2, max));
      const b = int(r, 1, a - 1);
      const ans = a - b;
      const cands: { v: number; reason: MistakeReason; text: string }[] = [
        { v: a + b, reason: 'added_instead', text: `You added ${a} + ${b}. The sign is −, which means take away, so the answer has to be smaller than ${a}.` },
      ];
      if (a >= 10 && ones(a) < ones(b)) {
        cands.push({ v: (tens(a) - tens(b)) * 10 + (ones(b) - ones(a)), reason: 'forgot_regroup', text: `The ones do not fit: ${ones(a)} is smaller than ${ones(b)}. You need to borrow a ten, not subtract the smaller ones from the bigger ones.` });
      }
      if (ans >= 10 && swapDigits(ans) !== ans) cands.push({ v: swapDigits(ans), reason: 'swapped_digits', text: 'You have the right digits in the wrong order. Check which one is the tens and which one is the ones.' });
      cands.push({ v: ans + 1, reason: 'off_by_one', text: oneAway(ans) }, { v: ans - 1, reason: 'off_by_one', text: oneAway(ans) });
      return num(skill, L, `${a} − ${b} = ?`, ans, cands, nChoices, r, { kind: 'numberline', start: a, hop: -b, max: a + 1 }, [
        'Taking away makes the number smaller.',
        `Start at ${a} on the number line and hop back ${b}.`,
        example(['Try 5 − 2: start at 5, hop back 4, 3.', 'Try 7 − 3: start at 7, hop back 6, 5, 4.', 'Try 9 − 1: start at 9 and hop back one.'], String(ans)),
      ]);
    }

    case 'multiplication': {
      const max = Math.min(cap, [3, 5, 7, 10, 12][L - 1]);
      const a = int(r, 2, Math.max(2, max));
      const b = int(r, 2, Math.max(2, max));
      return times(skill, L, a, b, nChoices, r, 'groups');
    }

    case 'timestables': {
      const sets = [[2, 5, 10], [3, 4], [6, 7], [8, 9], [11, 12]];
      // Mostly this level's tables, sometimes an earlier one so old facts stay fresh.
      const pool = r() < 0.3 && L > 1 ? sets.slice(0, L - 1).flat() : sets[L - 1];
      const t = pool[int(r, 0, pool.length - 1)];
      const b = int(r, 2, L <= 2 ? 10 : 12);
      return times(skill, L, t, b, nChoices, r, 'tables');
    }

    case 'division': {
      const max = Math.min(cap, [3, 5, 7, 10, 12][L - 1]);
      const b = int(r, 2, Math.max(2, max));
      const q = int(r, 2, Math.max(2, max));
      const D = b * q;
      const cands: { v: number; reason: MistakeReason; text: string }[] = [
        { v: D * b, reason: 'multiplied_instead', text: `You multiplied ${D} × ${b}. The sign is ÷, so we share ${D} into ${b} equal groups.` },
        { v: D - b, reason: 'subtracted_instead', text: `You took ${b} away from ${D}. Dividing means sharing equally into ${b} groups.` },
      ];
      if (b !== q) cands.push({ v: b, reason: 'picked_divisor', text: `That is the number of groups. We want to know how many go in EACH group.` });
      cands.push({ v: q + 1, reason: 'off_by_one', text: oneAway(q) }, { v: q - 1, reason: 'off_by_one', text: oneAway(q) });
      return num(skill, L, `${D} ÷ ${b} = ?`, q, cands, nChoices, r, L === 1 ? { kind: 'blocks', numbers: [D] } : { kind: 'none' }, [
        `Dividing means sharing ${D} equally into ${b} groups.`,
        `Ask yourself: ${b} times what number makes ${D}?`,
        example(['Try 6 ÷ 2: 2 times 3 makes 6, so each group gets 3.', 'Try 8 ÷ 4: 4 times 2 makes 8, so each group gets 2.', 'Try 12 ÷ 3: 3 times 4 makes 12.'], String(q)),
      ]);
    }

    case 'comparing': {
      const max = Math.min(cap, [10, 20, 100, 1000, 10000][L - 1]);
      const a = int(r, 0, max);
      let b = int(r, 0, max);
      if (b === a) b = a === max ? a - 1 : a + 1;
      const smaller = L >= 2 && r() < 0.5;
      const ans = smaller ? Math.min(a, b) : Math.max(a, b);
      const other = a + b - ans;
      const asked = smaller ? 'smaller' : 'bigger';
      const picked = smaller ? 'bigger' : 'smaller';
      return build(
        skill,
        L,
        `Which number is ${asked}?`,
        String(ans),
        [{ value: String(other), reason: 'picked_other', text: `You picked the ${picked} one. The question asks for the ${asked} one. ${max > 20 ? 'Compare the biggest place value first.' : 'Look at the blocks to see which pile is taller.'}` }],
        2,
        r,
        max <= 20 ? { kind: 'blocks', numbers: [a, b] } : { kind: 'none' },
        [
          max > 20 ? 'Start with the biggest place value (thousands, hundreds, then tens).' : 'Picture two piles of blocks. Which pile is taller?',
          `Read the question again: it asks for the ${asked} number.`,
          example(['Example: 34 and 38. The tens match, so the ones decide: 4 and 8.', 'Example: 7 and 12. Twelve has a ten, so it is bigger.'], String(ans)),
        ],
        () => String(int(r, 0, max)),
      );
    }

    case 'missing': {
      const max = Math.min(cap, [5, 10, 20, 50, 100][L - 1]);
      const total = int(r, 3, Math.max(3, max));
      const part = int(r, 1, total - 2);
      const sub = L >= 4 && r() < 0.5;
      const prompt = sub ? `${total} − ? = ${total - part}` : `${total - part} + ? = ${total}`;
      const known = total - part;
      const cands: { v: number; reason: MistakeReason; text: string }[] = sub
        ? [
            { v: total + known, reason: 'added_instead', text: `You added ${total} + ${known}. We are looking for the number taken away, so check the difference between ${total} and ${known}.` },
            { v: known, reason: 'picked_result', text: 'That number is already in the problem. We need the one that is missing.' },
          ]
        : [
            { v: total, reason: 'picked_total', text: 'That is the whole amount. We need the missing PART that goes with the number we already have.' },
            { v: total + known, reason: 'added_instead', text: `You added ${known} + ${total}. The total is already given: how many more to get from ${known} up to ${total}?` },
          ];
      cands.push({ v: part + 1, reason: 'off_by_one', text: oneAway(part) }, { v: part - 1, reason: 'off_by_one', text: oneAway(part) });
      return num(skill, L, prompt, part, cands, nChoices, r, L <= 2 ? { kind: 'blocks', numbers: [total] } : { kind: 'none' }, [
        'The question mark hides one number. Think about what is missing.',
        sub ? `Start at ${total} and count back until you reach ${known}. How many steps?` : `Start at ${known} and count up until you reach ${total}. How many steps?`,
        example(['Try 2 + ? = 5: count up from 2 to 5 (3, 4, 5).', 'Try 3 + ? = 7: count up from 3 to 7.'], String(part)),
      ]);
    }

    case 'patterns': {
      const steps = [[1], [2], [5, 10], [3, 4, 6], [3, 4, 6, 7]][L - 1];
      const step = steps[int(r, 0, steps.length - 1)];
      const start = int(r, 1, 10);
      const doubling = L === 5 && r() < 0.35;
      const first = Math.max(1, start % 4 || 1);
      const seq = Array.from({ length: 5 }, (_, i) => (doubling ? first * 2 ** i : start + step * i));
      const ans = seq[4];
      const gap = doubling ? seq[4] - seq[3] : step;
      const cands: { v: number; reason: MistakeReason; text: string }[] = [
        { v: seq[3], reason: 'repeated_last', text: 'You repeated the last number. A pattern keeps changing in the same way.' },
        { v: seq[3] + gap + 1, reason: 'wrong_step', text: 'The jump is a little bigger than that. Check how far apart the first two numbers are.' },
        { v: seq[3] + gap - 1, reason: 'wrong_step', text: 'The jump is a little smaller than that. Check how far apart the first two numbers are.' },
      ];
      return num(skill, L, `What comes next? ${seq.slice(0, 4).join(', ')}, ?`, ans, cands, nChoices, r, { kind: 'none' }, doubling
        ? ['Compare each number with the one before it.', `Is ${seq[1]} twice ${seq[0]}? Try the next pair too.`, `Do the same thing to ${seq[3]}.`]
        : ['Look at how much the numbers change each time.', `Find the gap between the first two numbers (${seq[0]} and ${seq[1]}).`, `Now add that same gap to ${seq[3]}.`]);
    }

    case 'fractions':
      return fractionProblem(L, nChoices, r);

    case 'time':
      return timeProblem(L, nChoices, r);

    case 'money':
      return moneyProblem(L, nChoices, r);

    case 'wordproblems':
      return wordProblem(L, nChoices, r, band);
  }
}

/**
 * Make a problem. `cap` is the biggest number a child may see (ages 4–7 never
 * see numbers over 100), and it applies to the wrong choices too.
 */
export function makeProblem(skill: MathSkill, level: number, nChoices: number, r: Rand = Math.random, cap = Infinity, band: AgeBand = '8-12'): MathProblem {
  return enforceCap(generate(skill, level, nChoices, r, cap, band), cap, r);
}

function enforceCap(p: MathProblem, cap: number, r: Rand): MathProblem {
  if (!Number.isFinite(cap) || !/^\d+$/.test(p.answer)) return p;
  const tooBig = p.choices.filter((c) => /^\d+$/.test(c) && Number(c) > cap);
  if (!tooBig.length) return p;
  const wrong = { ...p.wrong };
  const choices = p.choices.filter((c) => !tooBig.includes(c));
  for (const c of tooBig) delete wrong[c];
  const ans = Number(p.answer);
  let guard = 0;
  while (choices.length < p.choices.length && guard++ < 100) {
    const v = String(Math.min(cap, Math.max(0, ans + (r() < 0.5 ? -1 : 1) * int(r, 1, Math.max(2, Math.ceil(ans * 0.3))))));
    if (!choices.includes(v)) choices.push(v);
  }
  return { ...p, choices: shuffle(choices, r), wrong };
}

// ---------------------------------------------------------------- times facts

function times(skill: MathSkill, L: number, a: number, b: number, nChoices: number, r: Rand, style: 'groups' | 'tables'): MathProblem {
  const ans = a * b;
  const cands: { v: number; reason: MistakeReason; text: string }[] = [
    { v: a + b, reason: 'added_instead', text: `You added ${a} + ${b}. The sign is ×, which means ${a} groups of ${b}.` },
    { v: a * (b + 1), reason: 'neighbor_fact', text: `That is ${a} × ${b + 1}, a neighbour fact. Check you used ${b} groups, not ${b + 1}.` },
    { v: a * (b - 1), reason: 'neighbor_fact', text: `That is ${a} × ${b - 1}, a neighbour fact. Check you used ${b} groups, not ${b - 1}.` },
    { v: (a + 1) * b, reason: 'neighbor_fact', text: `That is ${a + 1} × ${b}, a neighbour fact. Check the first number is ${a}.` },
    { v: (a - 1) * b, reason: 'neighbor_fact', text: `That is ${a - 1} × ${b}, a neighbour fact. Check the first number is ${a}.` },
  ];
  if (ans >= 10 && swapDigits(ans) !== ans) cands.splice(1, 0, { v: swapDigits(ans), reason: 'swapped_digits', text: 'You have the right digits in the wrong order. Check which one is the tens and which one is the ones.' });
  const visual: Visual = ans <= 60 ? { kind: 'array', rows: a, cols: b } : { kind: 'none' };
  const hints =
    style === 'tables'
      ? [`Count by ${a}s on your fingers.`, `You need ${b} jumps of ${a}.`, `If you know ${a} × ${b - 1}, add one more ${a}.`]
      : [`${a} × ${b} means ${a} groups of ${b}.`, `Skip-count by ${b}, ${a} times. Keep track on your fingers.`, example(['Try 3 × 4: count 4, 8, 12.', 'Try 2 × 5: count 5, 10.', 'Try 5 × 2: count 2, 4, 6, 8, 10.'], String(ans))];
  return num(skill, L, `${a} × ${b} = ?`, ans, cands, nChoices, r, visual, hints);
}

// ------------------------------------------------------------------ fractions

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

function fractionProblem(L: number, nChoices: number, r: Rand): MathProblem {
  const skill: MathSkill = 'fractions';
  const fr = (n: number, d: number) => `${n}/${d}`;

  if (L <= 2) {
    // Name the fraction of the pizza that has toppings.
    const dens = L === 1 ? [2, 4] : [3, 6, 8];
    const d = dens[int(r, 0, dens.length - 1)];
    const n = int(r, 1, d - 1);
    const val = n / d;
    const cands = ([
      { value: fr(d - n, d), reason: 'counted_wrong_part', text: 'You counted the slices WITHOUT toppings. Count only the slices that have toppings.' },
      { value: fr(d, n), reason: 'flipped_fraction', text: 'The top and bottom are flipped. The bottom number says how many slices there are in all.' },
      { value: fr(n, Math.max(1, d - n)), reason: 'part_to_part', text: 'You compared the topped slices to the plain slices. A fraction compares the topped slices to ALL the slices.' },
    ] as Cand[]).filter((c) => {
      const [x, y] = c.value.split('/').map(Number);
      return Math.abs(x / y - val) > 1e-9;
    });
    const used = new Set<number>([val]);
    const uniq = cands.filter((c) => {
      const [x, y] = c.value.split('/').map(Number);
      if (used.has(x / y)) return false;
      used.add(x / y);
      return true;
    });
    return build(skill, L, 'What part of the pizza has toppings?', fr(n, d), uniq, nChoices, r, { kind: 'pizza', slices: d, colored: n }, [
      'Count all the slices first. That is the bottom number.',
      'Now count only the slices that have toppings. That is the top number.',
      example(['Example: a pizza with 4 slices and 1 topped slice is 1/4.', 'Example: 6 slices with 5 topped slices is 5/6.'], fr(n, d)),
    ], () => {
      const dd = [2, 3, 4, 6, 8][int(r, 0, 4)];
      const nn = int(r, 1, dd - 1);
      return used.has(nn / dd) ? fr(d, d + 1) : (used.add(nn / dd), fr(nn, dd));
    });
  }

  if (L === 3) {
    // Compare two fractions with the same bottom number.
    const d = [4, 6, 8, 10][int(r, 0, 3)];
    const a = int(r, 1, d - 1);
    let b = int(r, 1, d - 1);
    if (b === a) b = a === d - 1 ? a - 1 : a + 1;
    const smaller = r() < 0.5;
    const ans = smaller ? Math.min(a, b) : Math.max(a, b);
    const asked = smaller ? 'smaller' : 'bigger';
    return build(skill, L, `Which fraction is ${asked}?`, fr(ans, d), [{ value: fr(a + b - ans, d), reason: 'picked_other', text: `You picked the ${smaller ? 'bigger' : 'smaller'} one. With the same bottom number, compare the top numbers: more shaded parts is bigger.` }], 2, r, { kind: 'fractionbars', bars: [{ parts: d, shaded: a }, { parts: d, shaded: b }] }, [
      'Look at the bottom numbers. Are they the same?',
      'When the pieces are the same size, the one with more shaded pieces is bigger.',
      example(['Example: 2/8 and 5/8 have the same size pieces, and 5 pieces beat 2 pieces.', 'Example: 1/6 and 4/6 have the same size pieces, so 4 pieces beat 1 piece.'], fr(ans, d)),
    ], () => fr(int(r, 1, d - 1), d));
  }

  if (L === 4) {
    // Same top number, different bottom numbers: more slices means smaller slices.
    const n = int(r, 1, 3);
    const d1 = int(r, n + 1, 8);
    let d2 = int(r, n + 1, 8);
    if (d2 === d1) d2 = d1 === 8 ? d1 - 1 : d1 + 1;
    const smaller = r() < 0.5;
    const lo = Math.min(d1, d2);
    const hi = Math.max(d1, d2);
    // A bigger bottom number means smaller pieces, so the smaller fraction has the larger bottom.
    const ansD = smaller ? hi : lo;
    const otherD = smaller ? lo : hi;
    return build(skill, L, `Which fraction is ${smaller ? 'smaller' : 'bigger'}?`, fr(n, ansD), [{ value: fr(n, otherD), reason: 'bigger_bottom_bigger', text: 'More slices means each slice is smaller! With the same top number, a bigger bottom number is the smaller piece.' }], 2, r, { kind: 'fractionbars', bars: [{ parts: d1, shaded: n }, { parts: d2, shaded: n }] }, [
      'Both fractions have the same top number. Compare the sizes of the pieces.',
      'Picture sharing a pizza: more people sharing means smaller slices.',
      example(['Example: 1/2 of a pizza is more than 1/8 of the same pizza.', 'Example: a pizza cut in 3 gives bigger slices than one cut in 10.'], fr(n, ansD)),
    ], () => fr(n, int(r, n + 1, 9)));
  }

  // L5: add fractions with the same bottom number.
  const d = [4, 5, 6, 8, 10][int(r, 0, 4)];
  const a = int(r, 1, d - 2);
  const b = int(r, 1, d - 1 - a);
  const sum = a + b;
  const answer = fr(sum, d);
  const cands: Cand[] = [
    { value: fr(sum, d * 2), reason: 'added_bottoms', text: 'The bottom number tells the size of the pieces, and the pieces stay the same size when you add. Only the tops are added.' },
    { value: fr(sum + 1, d), reason: 'off_by_one', text: oneAway(sum) },
    { value: fr(Math.max(1, sum - 1), d), reason: 'off_by_one', text: oneAway(sum) },
  ];
  // 2/4 and 1/2 are the same size, so only keep fractions with a different value.
  const cleaned = cands.filter((c) => {
    const [x, y] = c.value.split('/').map(Number);
    return Math.abs(x / y - sum / d) > 1e-9 && gcd(x, y) >= 1;
  });
  return build(skill, L, `${fr(a, d)} + ${fr(b, d)} = ?`, answer, cleaned, nChoices, r, { kind: 'fractionbars', bars: [{ parts: d, shaded: a }, { parts: d, shaded: b }] }, [
    'The pieces are the same size, so you only need to count pieces.',
    'Add the top numbers. The bottom number stays the same.',
    example(['Example: 1/6 + 2/6: 1 piece and 2 pieces make 3 pieces of the same size.', 'Example: 2/5 + 1/5: 2 pieces and 1 piece make 3 pieces of the same size.'], answer),
  ], () => fr(int(r, 1, d), d + int(r, 0, 1) * d));
}

// ----------------------------------------------------------------------- time

export function formatTime(hour: number, minute: number): string {
  return `${hour}:${pad2(minute)}`;
}

function timeProblem(L: number, nChoices: number, r: Rand): MathProblem {
  const skill: MathSkill = 'time';
  const h = int(r, 1, 12);
  const minutes = [[0], [0, 30], [0, 15, 30, 45], [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55], null][L - 1];
  const m = minutes ? minutes[int(r, 0, minutes.length - 1)] : int(r, 0, 59);
  const answer = formatTime(h, m);
  const cands: Cand[] = [];
  const nextH = (h % 12) + 1;
  const prevH = h === 1 ? 12 : h - 1;
  if (m >= 15) {
    cands.push({ value: formatTime(nextH, m), reason: 'wrong_hour', text: 'The short hand has not reached the next number yet. It is still past the smaller hour, so check which number it just passed.' });
  } else {
    cands.push({ value: formatTime(prevH, m), reason: 'wrong_hour', text: 'Check the short hand: it points to the hour number, or just past it.' });
  }
  if (m % 5 === 0) {
    const swappedHour = m / 5 || 12;
    const swappedMin = (h * 5) % 60;
    cands.push({ value: formatTime(swappedHour, swappedMin), reason: 'hour_minute_swapped', text: 'It looks like the two hands got swapped. The SHORT hand shows the hour and the LONG hand shows the minutes.' });
  }
  if (L >= 4) {
    cands.push({ value: formatTime(h, (m + 5) % 60), reason: 'wrong_minute', text: 'Count the minutes by fives from the 12: each number on the clock is five minutes.' });
    cands.push({ value: formatTime(h, (m + 55) % 60), reason: 'wrong_minute', text: 'Count the minutes by fives from the 12: each number on the clock is five minutes.' });
  } else {
    cands.push({ value: formatTime(h, m === 0 ? 30 : 0), reason: 'wrong_minute', text: 'Look at the long hand: when it points straight up at the 12, it is o’clock; straight down at the 6 is half past.' });
  }
  return build(skill, L, 'What time does the clock show?', answer, cands, nChoices, r, { kind: 'clock', hour: h, minute: m }, [
    'The short hand shows the hour. The long hand shows the minutes.',
    L <= 2 ? 'When the long hand points straight up at the 12, it is o’clock. Straight down at the 6 is half past.' : 'Each number on the clock is 5 minutes. Count by fives from the 12 to the long hand.',
    example(['Say the hour first, then the minutes. For example, short hand at 4 and long hand at 12 is 4:00.', 'Say the hour first, then the minutes. For example, short hand at 9 and long hand at 12 is 9:00.'], answer),
  ], () => formatTime(int(r, 1, 12), minutes ? minutes[int(r, 0, minutes.length - 1)] : int(r, 0, 59)));
}

// ---------------------------------------------------------------------- money

const COIN_NAMES: Record<number, string> = { 1: 'penny', 5: 'nickel', 10: 'dime', 25: 'quarter', 100: 'dollar' };

export function formatMoney(cents: number): string {
  return cents < 100 ? `${cents}¢` : `$${(cents / 100).toFixed(2)}`;
}

function moneyProblem(L: number, nChoices: number, r: Rand): MathProblem {
  const skill: MathSkill = 'money';
  if (L === 5) {
    // Making change: what comes back?
    const price = int(r, 3, 19) * 5; // a multiple of 5 cents
    const paid = Math.ceil((price + 1) / 100) * 100 + (r() < 0.4 ? 100 : 0);
    const change = paid - price;
    const cands: Cand[] = [
      { value: formatMoney(price + paid), reason: 'added_instead', text: 'You added the price and the money paid. Change is what comes BACK to you, so subtract the price from what you paid.' },
      { value: formatMoney(price), reason: 'picked_total', text: 'That is the price. We want the change, the money that comes back.' },
      { value: formatMoney(change + 10), reason: 'off_by_ten', text: 'Check the tens: you are 10 cents too high.' },
      { value: formatMoney(Math.max(0, change - 10)), reason: 'off_by_ten', text: 'Check the tens: you are 10 cents too low.' },
    ];
    return build(skill, L, `A toy costs ${formatMoney(price)}. You pay ${formatMoney(paid)}. How much change do you get?`, formatMoney(change), cands, nChoices, r, { kind: 'none' }, [
      'Change is the money that comes back to you.',
      'Start at the price and count up to the amount you paid.',
      'Example: a 70¢ snack paid with $1.00. Count up: 70¢ to 80¢ to 90¢ to $1.00.',
    ], () => formatMoney(Math.max(5, change + (int(r, -4, 4) || 3) * 5)));
  }

  // Count coins.
  const pool = L === 1 ? [1, 5] : L === 2 ? [1, 5, 10] : L === 3 ? [1, 5, 10, 25] : [5, 10, 25, 100];
  const cap = [20, 50, 100, 500][Math.min(L, 4) - 1];
  const count = int(r, 2, L === 1 ? 5 : L === 2 ? 6 : 7);
  let values: number[] = [];
  for (let attempt = 0; attempt < 20; attempt++) {
    values = Array.from({ length: count }, () => pool[int(r, 0, pool.length - 1)]).sort((x, y) => y - x);
    if (values.reduce((s, v) => s + v, 0) <= cap && new Set(values).size >= Math.min(2, pool.length)) break;
  }
  const total = values.reduce((s, v) => s + v, 0);
  const cands: Cand[] = [{ value: formatMoney(values.length), reason: 'counted_coins', text: `You counted how many coins there are (${values.length}). Each kind of coin is worth a different amount!` }];
  // A common slip: reading a coin as another coin's value.
  const kinds = [...new Set(values)].filter((v) => v > 1);
  for (const kind of kinds) {
    const wrongValue = kind === 5 ? 10 : kind === 10 ? 5 : kind === 25 ? 10 : 50;
    const count_ = values.filter((v) => v === kind).length;
    cands.push({
      value: formatMoney(total - count_ * kind + count_ * wrongValue),
      reason: 'coin_value',
      text: `Remember: a ${COIN_NAMES[kind]} is worth ${kind}¢${kind === 100 ? '' : ''}. ${kind === 10 ? 'A dime is smaller than a nickel but worth more.' : ''}`.trim(),
    });
  }
  const smallest = Math.min(...values);
  cands.push({ value: formatMoney(total - smallest), reason: 'missed_coin', text: 'Count every coin exactly once. It looks like one coin got skipped.' });
  cands.push({ value: formatMoney(total + 5), reason: 'off_by_one', text: oneAway(total) }, { value: formatMoney(Math.max(1, total - 5)), reason: 'off_by_one', text: oneAway(total) });
  return build(skill, L, 'How much money is this?', formatMoney(total), cands, nChoices, r, { kind: 'coins', values }, [
    'Say what each coin is worth as you touch it. Start with the biggest.',
    'Keep a running total: after each coin, say the total so far.',
    'Example: a dime and a nickel. Say 10, then 15.',
  ], () => formatMoney(Math.max(1, total + (int(r, -6, 6) || 5) * 5)));
}

// -------------------------------------------------------------- word problems

const NAMES = ['Mia', 'Leo', 'Sam', 'Ava', 'Noah', 'Zoe', 'Ben', 'Lily', 'Max', 'Ella'];
const THINGS = ['stickers', 'apples', 'marbles', 'books', 'shells', 'pencils', 'balloons', 'cookies', 'acorns', 'stars'];

function wordProblem(L: number, nChoices: number, r: Rand, band: AgeBand): MathProblem {
  const skill: MathSkill = 'wordproblems';
  const name = NAMES[int(r, 0, NAMES.length - 1)];
  let other = NAMES[int(r, 0, NAMES.length - 1)];
  if (other === name) other = NAMES[(NAMES.indexOf(name) + 1) % NAMES.length];
  const things = THINGS[int(r, 0, THINGS.length - 1)];
  const young = band === '4-7';

  const ops: ('add' | 'sub' | 'more' | 'mult' | 'div' | 'two')[] =
    L === 1 ? ['add', 'sub'] : L === 2 ? ['add', 'sub'] : L === 3 ? (young ? ['add', 'sub', 'more'] : ['add', 'sub', 'more', 'mult']) : L === 4 ? ['mult', 'div', 'more', 'sub'] : ['two', 'two', 'mult', 'div'];
  const op = ops[int(r, 0, ops.length - 1)];
  const lim = L === 1 ? 9 : L === 2 ? 19 : 29;

  if (op === 'add') {
    const a = int(r, 2, Math.ceil(lim * 0.7));
    const b = int(r, 1, Math.min(lim - a, 12) || 1);
    const ans = a + b;
    return num(skill, L, `${name} has ${a} ${things}. ${name} finds ${b} more. How many ${things} does ${name} have now?`, ans, [
      { v: Math.abs(a - b), reason: 'wrong_operation', text: `You took ${Math.min(a, b)} away, but the story says ${name} FINDS more. When we get more, we put the groups together and add.` },
      { v: ans + 1, reason: 'off_by_one', text: oneAway(ans) },
      { v: ans - 1, reason: 'off_by_one', text: oneAway(ans) },
    ], nChoices, r, { kind: 'blocks', numbers: [a, b] }, [
      'Read the story again and tell it in your own words.',
      'Clue words: “more” and “now” tell you the groups are put together.',
      'Draw a quick picture, or use blocks to act it out.',
    ]);
  }
  if (op === 'sub') {
    const a = int(r, 3, lim);
    const b = int(r, 1, a - 1);
    const ans = a - b;
    return num(skill, L, `${name} has ${a} ${things}. ${name} gives ${b} to a friend. How many ${things} are left?`, ans, [
      { v: a + b, reason: 'wrong_operation', text: `You added, but ${name} GIVES some away. When some go away, we take away. The answer is smaller than ${a}.` },
      { v: ans + 1, reason: 'off_by_one', text: oneAway(ans) },
      { v: ans - 1, reason: 'off_by_one', text: oneAway(ans) },
    ], nChoices, r, { kind: 'blocks', numbers: [a, b] }, [
      'Read the story again and tell it in your own words.',
      'Clue words: “gives” and “left” tell you some go away.',
      'Draw the ones you start with, then cross some out.',
    ]);
  }
  if (op === 'more') {
    const b = int(r, 2, Math.ceil(lim * 0.6));
    const a = b + int(r, 1, Math.max(1, Math.min(9, lim - b)));
    const ans = a - b;
    return num(skill, L, `${name} has ${a} ${things} and ${other} has ${b}. How many more ${things} does ${name} have than ${other}?`, ans, [
      { v: a + b, reason: 'wrong_operation', text: `You added the two groups. “How many MORE” asks for the difference, how much bigger one pile is.` },
      { v: a, reason: 'picked_total', text: `That is how many ${name} has. We want how many MORE than ${other}.` },
      { v: ans + 1, reason: 'off_by_one', text: oneAway(ans) },
    ], nChoices, r, { kind: 'blocks', numbers: [a, b] }, [
      'Read the question again. “How many more” compares two piles.',
      'Line the two piles up side by side. How many are left over in the bigger pile?',
      'Or count up from the smaller number to the bigger one.',
    ]);
  }
  if (op === 'mult') {
    const maxF = L <= 3 ? 5 : 10;
    const a = int(r, 2, maxF);
    const b = int(r, 2, maxF);
    const ans = a * b;
    return num(skill, L, `There are ${a} bags. Each bag has ${b} ${things}. How many ${things} are there in all?`, ans, [
      { v: a + b, reason: 'wrong_operation', text: `You added ${a} + ${b}. The story has ${a} equal bags with ${b} in EACH, so we use groups of: ${a} × ${b}.` },
      { v: a * (b + 1), reason: 'neighbor_fact', text: `That is ${a} × ${b + 1}. Check there are ${b} in each bag.` },
      { v: a * (b - 1), reason: 'neighbor_fact', text: `That is ${a} × ${b - 1}. Check there are ${b} in each bag.` },
    ], nChoices, r, { kind: 'none' }, [
      'Read the story again. Are the groups the same size?',
      'Clue words: “each” and “in all” point to equal groups.',
      'Skip-count: add the size of one bag again and again, once for each bag.',
    ]);
  }
  if (op === 'div') {
    const maxF = L <= 4 ? 6 : 10;
    const b = int(r, 2, maxF);
    const q = int(r, 2, maxF);
    const D = b * q;
    return num(skill, L, `${name} puts ${D} ${things} into ${b} equal groups. How many ${things} are in each group?`, q, [
      { v: D - b, reason: 'wrong_operation', text: `You took ${b} away from ${D}. “Equal groups” means we share, so we divide.` },
      { v: D * b, reason: 'multiplied_instead', text: `You multiplied. Sharing ${D} into ${b} equal groups makes the number in each group smaller, not bigger.` },
      { v: b, reason: 'picked_divisor', text: 'That is the number of groups. We want to know how many are in EACH group.' },
    ], nChoices, r, { kind: 'none' }, [
      'Read the story again. Are things being shared equally?',
      'Clue words: “equal groups” and “each” point to sharing.',
      `Try dealing out the ${things} one at a time, like cards, into each group.`,
    ]);
  }
  // Two steps: get more, then give some away.
  const a = int(r, 5, 25);
  const b = int(r, 2, 15);
  const c = int(r, 1, a + b - 2);
  const ans = a + b - c;
  return num(skill, L, `${name} has ${a} ${things}. ${name} gets ${b} more, and then gives ${c} away. How many ${things} does ${name} have now?`, ans, [
    { v: a + b, reason: 'forgot_second_step', text: `You did the first step, but ${name} also gives ${c} away. There are two steps.` },
    { v: a - c + b + c, reason: 'forgot_second_step', text: 'Check the story again: some things are added and some go away.' },
    { v: a + b + c, reason: 'wrong_operation', text: `You added ${c}, but ${name} GIVES those away. Those get taken away.` },
    { v: Math.abs(a - b - c), reason: 'wrong_operation', text: `${name} GETS ${b} more, so those are added first, not taken away.` },
  ], nChoices, r, { kind: 'none' }, [
    'This story has two steps. Say each step out loud.',
    'Do the first step, then use that answer for the second step.',
    'Write the number after each step so you do not lose your place.',
  ]);
}

// -------------------------------------------------------------------- hints

/** The kind, exact message for a wrong choice, plus the mistake reason. */
export function explainMistake(problem: MathProblem, chosen: string): Mistake {
  return problem.wrong[chosen] ?? { reason: 'guess', text: 'Not quite yet. Look at the picture again, or tap for a hint.' };
}

/** Hint `n` (0, 1 or 2). Further requests repeat the last hint. */
export function hintFor(problem: MathProblem, n: number): string {
  return problem.hints[Math.min(Math.max(0, n), problem.hints.length - 1)];
}
