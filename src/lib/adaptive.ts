/**
 * Adaptive difficulty shared by Math Gym and the Reading room.
 *
 * Principles:
 * - Speed never matters: nothing in here takes or uses a time.
 * - Only the first try of each question moves the level. Trying again is
 *   pure effort, and effort is rewarded: a question solved after retrying
 *   "forgives" one earlier miss, so persistence never pushes a child down.
 * - Three right in a row moves up. Falling needs three net misses (or two
 *   when the last four were all misses). One bad day does not undo progress.
 * - A child who is stuck gets one easier "scaffold" question without losing
 *   their level, and every sixth question revisits the level below as a
 *   gentle review.
 * - Mistakes are tallied by reason, so parents see "adds when it should
 *   take away" instead of just a score.
 */

export const MAX_LEVEL = 5;
export const UP_RUN = 3;
export const DOWN_MISSES = 3;
export const REVIEW_EVERY = 6;
const RECENT = 8;

export interface SkillProgress {
  level: number;
  attempts: number;
  correct: number;
  /** Consecutive correct first tries at the current level. */
  run: number;
  /** Misses at the current level (see `forgiven`). */
  misses: number;
  /** First-try results, newest last (up to 8). Optional so older saved data still loads. */
  recent?: boolean[];
  /** Misses forgiven because the child kept trying and got it. */
  forgiven?: number;
  /** Questions solved after at least one retry. */
  efforts?: number;
  hintsUsed?: number;
  /** Mistake reason -> how many times (see mistakeLabels.ts). */
  mistakes?: Record<string, number>;
  /** Questions since the last review question. */
  sinceReview?: number;
}

export type PracticeKind = 'normal' | 'scaffold' | 'review';

export interface Outcome {
  correct: boolean;
  /** Why a wrong first try was wrong, when known. */
  reason?: string;
  /** Scaffold and review questions count in the stats but never move the level. */
  practice?: PracticeKind;
}

export function freshSkill(): SkillProgress {
  return { level: 1, attempts: 0, correct: 0, run: 0, misses: 0, recent: [], forgiven: 0, efforts: 0, hintsUsed: 0, mistakes: {}, sinceReview: 0 };
}

function norm(p: SkillProgress): Required<SkillProgress> {
  return {
    ...p,
    recent: p.recent ?? [],
    forgiven: p.forgiven ?? 0,
    efforts: p.efforts ?? 0,
    hintsUsed: p.hintsUsed ?? 0,
    mistakes: p.mistakes ?? {},
    sinceReview: p.sinceReview ?? 0,
  };
}

/** Share of correct answers among the last `n` first tries, or null with fewer than 3. */
export function recentAccuracy(p: SkillProgress, n = 6): number | null {
  const r = (p.recent ?? []).slice(-n);
  return r.length < 3 ? null : r.filter(Boolean).length / r.length;
}

/**
 * Record the result of a question's FIRST try. Kept compatible with the old
 * `adapt(p, true | false)` calls.
 */
export function adapt(p: SkillProgress, outcome: boolean | Outcome, maxLevel = MAX_LEVEL): SkillProgress {
  const o: Outcome = typeof outcome === 'boolean' ? { correct: outcome } : outcome;
  const q = norm(p);
  const next: Required<SkillProgress> = {
    ...q,
    attempts: q.attempts + 1,
    correct: q.correct + (o.correct ? 1 : 0),
    sinceReview: q.sinceReview + 1,
    mistakes: { ...q.mistakes },
  };
  if (!o.correct && o.reason) next.mistakes[o.reason] = (next.mistakes[o.reason] ?? 0) + 1;

  const practice = o.practice ?? 'normal';
  if (practice === 'review') next.sinceReview = 0;
  if (practice !== 'normal') return next; // stats only

  next.recent = [...q.recent, o.correct].slice(-RECENT);
  const moved = (level: number): Required<SkillProgress> => ({ ...next, level, run: 0, misses: 0, forgiven: 0, recent: [] });

  if (o.correct) {
    next.run = q.run + 1;
    const acc = recentAccuracy(next);
    if (next.run >= UP_RUN && q.level < maxLevel && (acc === null || acc >= 0.7)) return moved(q.level + 1);
    return next;
  }
  next.run = 0;
  next.misses = q.misses + 1;
  const net = Math.max(0, next.misses - next.forgiven);
  const lastFourAllMissed = next.recent.length >= 4 && next.recent.slice(-4).every((x) => !x);
  if ((net >= DOWN_MISSES || (net >= 2 && lastFourAllMissed)) && q.level > 1) return moved(q.level - 1);
  return next;
}

/**
 * Credit effort after a question is finished: solved after retrying, and/or
 * hints used. A retry-then-solve forgives one miss (up to three at a time).
 */
export function creditEffort(p: SkillProgress, e: { retried?: boolean; hints?: number }): SkillProgress {
  const q = norm(p);
  return {
    ...q,
    efforts: q.efforts + (e.retried ? 1 : 0),
    forgiven: Math.min(3, q.forgiven + (e.retried ? 1 : 0)),
    hintsUsed: q.hintsUsed + (e.hints ?? 0),
  };
}

/** Which level to serve next, and why. Pure and deterministic. */
export function servedLevel(p: SkillProgress, maxLevel = MAX_LEVEL): { level: number; kind: PracticeKind } {
  const q = norm(p);
  const level = Math.min(q.level, maxLevel);
  const lastThree = q.recent.slice(-3);
  if (level > 1 && lastThree.length === 3 && lastThree.every((x) => !x)) return { level: level - 1, kind: 'scaffold' };
  if (level > 1 && q.sinceReview >= REVIEW_EVERY) return { level: level - 1, kind: 'review' };
  return { level, kind: 'normal' };
}

/** Effort points for one question. Never depends on time. */
export function effortPoints(e: { solved: boolean; retried: boolean; hints: number }): number {
  return 1 + (e.solved && e.retried ? 2 : 0) + Math.min(2, e.hints);
}

/** The mistake reason the child makes most, or null. */
export function topMistake(p: SkillProgress | undefined): { reason: string; count: number } | null {
  const entries = Object.entries(p?.mistakes ?? {}).filter(([r, n]) => n > 0 && r !== 'guess');
  if (!entries.length) return null;
  entries.sort((a, b) => b[1] - a[1]);
  return { reason: entries[0][0], count: entries[0][1] };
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
