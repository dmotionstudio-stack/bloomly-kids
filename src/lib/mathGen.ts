/**
 * Math Gym problem generator and adaptive difficulty. Runs fully on the
 * device (no AI needed), so practice is deterministic and private.
 */
import type { MathSkill } from '../safety/ageBands';
import type { MathSkillProgress } from '../state/types';

export type Visual =
  | { kind: 'blocks'; numbers: number[] }
  | { kind: 'groups'; groups: number; each: number }
  | { kind: 'numberline'; start: number; hop: number; max: number }
  | { kind: 'pizza'; slices: number; colored: number }
  | { kind: 'none' };

export interface MathProblem {
  skill: MathSkill;
  level: number;
  prompt: string;
  answer: string;
  choices: string[];
  visual: Visual;
}

export const MAX_LEVEL = 5;

type Rand = () => number;
const int = (r: Rand, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

/** `cap` limits the biggest number shown (ages 4–7 never see numbers over 100). */
export function makeProblem(skill: MathSkill, level: number, nChoices: number, r: Rand = Math.random, cap = Infinity): MathProblem {
  const L = Math.max(1, Math.min(MAX_LEVEL, level));
  switch (skill) {
    case 'counting': {
      const n = int(r, 1, [5, 10, 15, 20, 30][L - 1]);
      return numeric(skill, L, `How many blocks are there?`, n, nChoices, r, { kind: 'blocks', numbers: [n] });
    }
    case 'addition': {
      const max = [5, 10, 20, 50, 100][L - 1];
      const a = int(r, 0, max);
      const b = int(r, 0, max - a);
      const visual: Visual = L <= 2 ? { kind: 'blocks', numbers: [a, b] } : { kind: 'numberline', start: a, hop: b, max: a + b + 2 };
      return numeric(skill, L, `${a} + ${b} = ?`, a + b, nChoices, r, visual);
    }
    case 'subtraction': {
      const max = [5, 10, 20, 50, 100][L - 1];
      const a = int(r, 1, max);
      const b = int(r, 0, a);
      return numeric(skill, L, `${a} − ${b} = ?`, a - b, nChoices, r, { kind: 'numberline', start: a, hop: -b, max: a + 1 });
    }
    case 'multiplication': {
      const max = [3, 5, 7, 10, 12][L - 1];
      const a = int(r, 1, max);
      const b = int(r, 1, max);
      return numeric(skill, L, `${a} × ${b} = ?`, a * b, nChoices, r, { kind: 'groups', groups: a, each: b });
    }
    case 'division': {
      const max = [3, 5, 7, 10, 12][L - 1];
      const b = int(r, 1, max);
      const q = int(r, 1, max);
      return numeric(skill, L, `${b * q} ÷ ${b} = ?`, q, nChoices, r, { kind: 'groups', groups: b, each: q });
    }
    case 'comparing': {
      const max = Math.min(cap, [10, 20, 100, 1000, 10000][L - 1]);
      const a = int(r, 0, max);
      let b = int(r, 0, max);
      if (b === a) b = a === max ? a - 1 : a + 1;
      // From level 2 on, sometimes ask for the smaller number.
      const smaller = L >= 2 && r() < 0.5;
      const answer = String(smaller ? Math.min(a, b) : Math.max(a, b));
      return {
        skill,
        level: L,
        prompt: `Which number is ${smaller ? 'smaller' : 'bigger'}?`,
        answer,
        choices: shuffle([String(a), String(b)], r),
        visual: max <= 20 ? { kind: 'blocks', numbers: [a, b] } : { kind: 'none' },
      };
    }
    case 'missing': {
      const max = [5, 10, 20, 50, 100][L - 1];
      const total = int(r, 2, max);
      const part = int(r, 1, total - 1);
      // Levels 4 and 5 also hide a number inside a subtraction.
      const sub = L >= 4 && r() < 0.5;
      const prompt = sub ? `${total} − ? = ${total - part}` : `${total - part} + ? = ${total}`;
      return numeric(skill, L, prompt, part, nChoices, r, L <= 2 ? { kind: 'blocks', numbers: [total] } : { kind: 'none' });
    }
    case 'patterns': {
      const steps = [[1], [2], [5, 10], [3, 4, 6], [3, 4, 6, 7]][L - 1];
      const step = steps[int(r, 0, steps.length - 1)];
      const start = int(r, 1, 10);
      // Level 5 also has doubling patterns: 2, 4, 8, ?
      const doubling = L === 5 && r() < 0.35;
      const seq = Array.from({ length: 5 }, (_, i) => (doubling ? Math.max(1, start % 4 || 1) * 2 ** i : start + step * i));
      const answer = seq[4];
      return numeric(skill, L, `What comes next? ${seq.slice(0, 4).join(', ')}, ?`, answer, nChoices, r, { kind: 'none' });
    }
    case 'fractions': {
      const dens = [[2], [2, 4], [2, 3, 4], [3, 4, 6], [4, 6, 8]][L - 1];
      const d = dens[int(r, 0, dens.length - 1)];
      const n = int(r, 1, d - 1 || 1);
      const answer = `${n}/${d}`;
      const pool = new Set<string>([answer]);
      const values = new Set<number>([n / d]);
      let guard = 0;
      while (pool.size < nChoices && guard++ < 80) {
        const dd = [2, 3, 4, 6, 8][int(r, 0, 4)];
        const nn = int(r, 1, Math.max(1, dd - 1));
        // Skip equivalent fractions (2/4 vs 1/2) so only one choice is right.
        if (values.has(nn / dd)) continue;
        values.add(nn / dd);
        pool.add(`${nn}/${dd}`);
      }
      return {
        skill,
        level: L,
        prompt: 'What part of the pizza has toppings?',
        answer,
        choices: shuffle([...pool], r),
        visual: { kind: 'pizza', slices: d, colored: n },
      };
    }
  }
}

function numeric(skill: MathSkill, level: number, prompt: string, ans: number, nChoices: number, r: Rand, visual: Visual): MathProblem {
  const pool = new Set<number>([ans]);
  let guard = 0;
  while (pool.size < nChoices && guard++ < 50) {
    const delta = int(r, 1, Math.max(2, Math.ceil(ans * 0.3)));
    const cand = r() < 0.5 ? ans - delta : ans + delta;
    if (cand >= 0) pool.add(cand);
  }
  return { skill, level, prompt, answer: String(ans), choices: shuffle([...pool].map(String), r), visual };
}

function shuffle<T>(a: T[], r: Rand): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function freshSkill(): MathSkillProgress {
  return { level: 1, attempts: 0, correct: 0, run: 0, misses: 0 };
}

/**
 * Adaptive difficulty: three right in a row moves up a level; two misses at a
 * level moves down. Speed never matters.
 */
export function adapt(p: MathSkillProgress, correct: boolean): MathSkillProgress {
  const next = { ...p, attempts: p.attempts + 1, correct: p.correct + (correct ? 1 : 0) };
  if (correct) {
    next.run = p.run + 1;
    if (next.run >= 3 && p.level < MAX_LEVEL) return { ...next, level: p.level + 1, run: 0, misses: 0 };
    return next;
  }
  next.run = 0;
  next.misses = p.misses + 1;
  if (next.misses >= 2 && p.level > 1) return { ...next, level: p.level - 1, misses: 0 };
  return next;
}

/** Consecutive practice days ending today (or yesterday, so a streak isn't lost before you play). */
export function effortStreak(days: string[], today: string): number {
  const set = new Set(days);
  const d = new Date(`${today}T12:00:00`);
  if (!set.has(today)) d.setDate(d.getDate() - 1);
  let n = 0;
  for (;;) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!set.has(key)) return n;
    n++;
    d.setDate(d.getDate() - 1);
  }
}
