import { scenarios, routines, sortGames } from '../../content/library';
import { activitiesFor, isLevelUnlocked, levelProgress, LEVELS, pickRound, shuffleSteps, toUnlock, UNLOCK_FRACTION } from '../lifePath';
import type { AgeBand } from '../../safety/types';

const bands: AgeBand[] = ['4-7', '8-12'];

describe('Life Skills path content', () => {
  it('gives every age band at least five activities in every level', () => {
    for (const band of bands) for (const { level } of LEVELS) expect(activitiesFor(band, level).length).toBeGreaterThanOrEqual(5);
  });

  it('has unique ids and every scenario has exactly one safe choice', () => {
    const ids = [...scenarios.map((s) => s.id), ...routines.map((r) => r.id), ...sortGames.map((g) => g.id)];
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of scenarios) {
      expect({ id: s.id, safe: s.choices.filter((c) => c.safe).length }).toEqual({ id: s.id, safe: 1 });
      expect(s.choices.length).toBeGreaterThanOrEqual(2);
      expect([1, 2, 3]).toContain(s.level);
    }
  });

  it('has enough items on both sides of every sorting game', () => {
    for (const g of sortGames) {
      expect(g.items.filter((i) => i.bucket === 'a').length).toBeGreaterThanOrEqual(3);
      expect(g.items.filter((i) => i.bucket === 'b').length).toBeGreaterThanOrEqual(3);
    }
  });

  it('makes the older band’s hardest level harder: online safety only for 8–12', () => {
    const ids = (b: AgeBand) => activitiesFor(b, 3).map((a) => a.id);
    expect(ids('8-12')).toContain('online-friend');
    expect(ids('4-7')).not.toContain('online-friend');
  });
});

describe('Life Skills level unlocking', () => {
  it('always opens level 1 and unlocks the next level at half done', () => {
    const l1 = activitiesFor('4-7', 1);
    expect(isLevelUnlocked([], '4-7', 1)).toBe(true);
    expect(isLevelUnlocked([], '4-7', 2)).toBe(false);
    const need = Math.ceil(l1.length * UNLOCK_FRACTION);
    const done = l1.slice(0, need - 1).map((a) => a.id);
    expect(isLevelUnlocked(done, '4-7', 2)).toBe(false);
    expect(toUnlock(done, '4-7', 2)).toBe(1);
    expect(isLevelUnlocked(l1.slice(0, need).map((a) => a.id), '4-7', 2)).toBe(true);
  });

  it('lets a parent open every level', () => {
    expect(isLevelUnlocked([], '8-12', 3, true)).toBe(true);
  });

  it('reports progress per level', () => {
    const l1 = activitiesFor('8-12', 1);
    const p = levelProgress([l1[0].id, 'unrelated'], '8-12', 1);
    expect(p).toMatchObject({ done: 1, total: l1.length });
  });
});

describe('Life Skills game rounds', () => {
  it('mixes both answers in a round and never repeats an item', () => {
    for (const g of sortGames) {
      const round = pickRound(g, Math.random, 6);
      expect(round).toHaveLength(6);
      expect(new Set(round.map((i) => i.text)).size).toBe(6);
      expect(round.some((i) => i.bucket === 'a')).toBe(true);
      expect(round.some((i) => i.bucket === 'b')).toBe(true);
    }
  });

  it('never leaves ordered steps already in order', () => {
    for (let n = 0; n < 40; n++) {
      const order = shuffleSteps(['a', 'b', 'c', 'd', 'e']);
      expect([...order].sort()).toEqual([0, 1, 2, 3, 4]);
      expect(order.every((v, i) => v === i)).toBe(false);
    }
  });
});
