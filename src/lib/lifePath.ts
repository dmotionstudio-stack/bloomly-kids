/**
 * The Life Skills path: three levels that unlock gradually.
 *
 * Level 1 is always open. A level opens when the child has finished at least
 * half of the activities in the one before it (a parent can open them all in
 * Settings). Every level mixes scenarios, habits and games, and gets harder:
 * level 1 is first safety steps, level 2 builds skills, level 3 is trickier
 * real-world situations (online safety, calling for help, trusting feelings).
 */
import { calmTools, routines, scenarios, sortGames, type Routine, type Scenario, type SortGame } from '../content/library';
import type { AgeBand } from '../safety/types';

export const LEVELS = [
  { level: 1, name: 'Seedling', emoji: '🌱', blurb: 'First steps to stay safe and healthy' },
  { level: 2, name: 'Sprout', emoji: '🌿', blurb: 'Building safety skills' },
  { level: 3, name: 'Tree', emoji: '🌳', blurb: 'Tricky real-life situations' },
] as const;

export const UNLOCK_FRACTION = 0.5;
export const ROUND_SIZE = 6;

export type Activity =
  | { kind: 'scenario'; id: string; title: string; emoji: string; scenario: Scenario }
  | { kind: 'routine'; id: string; title: string; emoji: string; routine: Routine }
  | { kind: 'order'; id: string; title: string; emoji: string; routine: Routine }
  | { kind: 'sort'; id: string; title: string; emoji: string; game: SortGame };

export function activitiesFor(band: AgeBand, level: number): Activity[] {
  const out: Activity[] = [];
  for (const s of scenarios) if (s.level === level && s.bands.includes(band)) out.push({ kind: 'scenario', id: s.id, title: s.title, emoji: s.emoji, scenario: s });
  for (const g of sortGames) if (g.level === level && g.bands.includes(band)) out.push({ kind: 'sort', id: g.id, title: g.title, emoji: g.emoji, game: g });
  for (const r of routines) {
    if (r.level !== level || !r.bands.includes(band)) continue;
    out.push({ kind: 'routine', id: r.id, title: r.title, emoji: r.emoji, routine: r });
    if (r.ordered) out.push({ kind: 'order', id: `order-${r.id}`, title: `Put in order: ${r.title}`, emoji: '🔢', routine: r });
  }
  return out;
}

export function levelProgress(done: string[], band: AgeBand, level: number): { done: number; total: number; fraction: number } {
  const acts = activitiesFor(band, level);
  const count = acts.filter((a) => done.includes(a.id)).length;
  return { done: count, total: acts.length, fraction: acts.length ? count / acts.length : 1 };
}

export function isLevelUnlocked(done: string[], band: AgeBand, level: number, unlockAll = false): boolean {
  if (unlockAll || level <= 1) return true;
  return levelProgress(done, band, level - 1).fraction >= UNLOCK_FRACTION;
}

/** How many more activities finish unlocking the next level. */
export function toUnlock(done: string[], band: AgeBand, level: number): number {
  const p = levelProgress(done, band, level - 1);
  return Math.max(0, Math.ceil(p.total * UNLOCK_FRACTION) - p.done);
}

/** A round of a sorting game: a shuffled mix of both buckets (so neither answer dominates). */
export function pickRound(game: SortGame, rand: () => number = Math.random, size = ROUND_SIZE): SortGame['items'] {
  const shuffle = <T,>(a: T[]) => {
    const o = [...a];
    for (let i = o.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [o[i], o[j]] = [o[j], o[i]];
    }
    return o;
  };
  const a = shuffle(game.items.filter((i) => i.bucket === 'a'));
  const b = shuffle(game.items.filter((i) => i.bucket === 'b'));
  const half = Math.floor(size / 2);
  return shuffle([...a.slice(0, half), ...b.slice(0, size - half)]);
}

/** Shuffle steps so they are never already in the right order. */
export function shuffleSteps(steps: string[], rand: () => number = Math.random): number[] {
  const idx = steps.map((_, i) => i);
  for (let tries = 0; tries < 20; tries++) {
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    if (idx.some((v, i) => v !== i)) break;
  }
  return idx;
}

export const calmToolCount = calmTools.length;
