import { adapt, creditEffort, effortPoints, freshSkill, MAX_LEVEL, recentAccuracy, servedLevel, topMistake, type SkillProgress } from '../adaptive';

const run = (p: SkillProgress, results: (boolean | { correct: boolean; reason?: string })[], max = MAX_LEVEL) => results.reduce((acc, r) => adapt(acc, r, max), p);

describe('adaptive difficulty', () => {
  it('moves up after three right first tries in a row', () => {
    let s = freshSkill();
    s = run(s, [true, true]);
    expect(s.level).toBe(1);
    s = run(s, [true]);
    expect(s.level).toBe(2);
    expect(s.run).toBe(0);
  });

  it('is still compatible with the old true/false calls and never passes the top level', () => {
    let s = freshSkill();
    for (let i = 0; i < 40; i++) s = adapt(s, true);
    expect(s.level).toBe(MAX_LEVEL);
    expect(run(freshSkill(), [true, true, true, true, true, true], 2).level).toBe(2);
  });

  it('needs three misses to move down, so one bad moment does not undo progress', () => {
    let s: SkillProgress = { ...freshSkill(), level: 3 };
    s = run(s, [false]);
    expect(s.level).toBe(3);
    s = run(s, [false]);
    expect(s.level).toBe(3);
    s = run(s, [false]);
    expect(s.level).toBe(2);
    expect(s.misses).toBe(0);
  });

  it('moves down faster only when the last four were all misses', () => {
    // two misses after three right answers: stays
    let s: SkillProgress = run({ ...freshSkill(), level: 3 }, [true, true, false, false]);
    expect(s.level).toBe(3);
    // four straight misses with two net misses: down
    s = run({ ...freshSkill(), level: 3, misses: 1, recent: [false, false, false] }, [false]);
    expect(s.level).toBe(2);
  });

  it('never goes below level 1', () => {
    expect(run(freshSkill(), [false, false, false, false, false]).level).toBe(1);
  });

  it('rewards effort: solving after retrying forgives a miss', () => {
    let s: SkillProgress = { ...freshSkill(), level: 3 };
    s = run(s, [false, false]);
    s = creditEffort(s, { retried: true });
    s = run(s, [false]); // three misses, one forgiven
    expect(s.level).toBe(3);
    expect(s.efforts).toBe(1);
    // without the effort credit the same sequence would have dropped a level
    expect(run({ ...freshSkill(), level: 3 }, [false, false, false]).level).toBe(2);
  });

  it('caps how many misses can be forgiven at once and counts hints', () => {
    let s = freshSkill();
    for (let i = 0; i < 6; i++) s = creditEffort(s, { retried: true, hints: 1 });
    expect(s.forgiven).toBe(3);
    expect(s.efforts).toBe(6);
    expect(s.hintsUsed).toBe(6);
  });

  it('tallies mistakes by reason and reports the most common', () => {
    let s = run(freshSkill(), [
      { correct: false, reason: 'added_instead' },
      { correct: false, reason: 'added_instead' },
      { correct: false, reason: 'off_by_one' },
      { correct: true },
    ]);
    expect(s.mistakes).toEqual({ added_instead: 2, off_by_one: 1 });
    expect(topMistake(s)).toEqual({ reason: 'added_instead', count: 2 });
    expect(topMistake(freshSkill())).toBeNull();
    s = run(freshSkill(), [{ correct: false, reason: 'guess' }]);
    expect(topMistake(s)).toBeNull(); // plain guesses are not a pattern
  });

  it('serves a gentler scaffold question when stuck, without losing the level', () => {
    // three misses in a row, but two forgiven by persistence, so the level holds
    let s: SkillProgress = { ...freshSkill(), level: 3, forgiven: 2 };
    s = run(s, [false, false, false]);
    expect(s.level).toBe(3);
    expect(servedLevel(s)).toEqual({ level: 2, kind: 'scaffold' });
  });

  it('serves a review question every sixth question, and review results never move the level', () => {
    let s: SkillProgress = { ...freshSkill(), level: 3, sinceReview: 5 };
    expect(servedLevel(s)).toEqual({ level: 3, kind: 'normal' });
    s = adapt(s, { correct: true }, 5);
    expect(servedLevel(s)).toEqual({ level: 2, kind: 'review' });
    const before = s.level;
    s = adapt(s, { correct: false, reason: 'off_by_one', practice: 'review' });
    expect(s.level).toBe(before);
    expect(s.sinceReview).toBe(0);
    expect(s.attempts).toBeGreaterThan(0);
    expect(servedLevel(s).kind).toBe('normal');
    // scaffold and review answers do not touch the run either
    const s2 = adapt({ ...freshSkill(), level: 2, run: 2 }, { correct: true, practice: 'scaffold' });
    expect(s2.run).toBe(2);
    expect(s2.level).toBe(2);
  });

  it('never serves below level 1 or above the topic’s cap', () => {
    expect(servedLevel(freshSkill()).level).toBe(1);
    expect(servedLevel({ ...freshSkill(), level: 5 }, 3).level).toBe(3);
  });

  it('reports recent accuracy only once there is enough evidence', () => {
    expect(recentAccuracy(freshSkill())).toBeNull();
    expect(recentAccuracy(run(freshSkill(), [true, false, true, true]))).toBeCloseTo(0.75);
  });

  it('gives effort points for trying, retrying and using hints, and has no way to use speed', () => {
    expect(effortPoints({ solved: false, retried: false, hints: 0 })).toBe(1);
    expect(effortPoints({ solved: true, retried: true, hints: 0 })).toBe(3);
    expect(effortPoints({ solved: true, retried: true, hints: 2 })).toBe(5);
    expect(effortPoints({ solved: true, retried: false, hints: 9 })).toBe(3); // hints are capped
    expect(adapt.length).toBeLessThanOrEqual(3); // no time parameter anywhere
    // the clock makes no difference
    const spy = jest.spyOn(Date, 'now');
    spy.mockReturnValue(1);
    const a = run(freshSkill(), [true, true, true]);
    spy.mockReturnValue(9_999_999_999);
    const b = run(freshSkill(), [true, true, true]);
    spy.mockRestore();
    expect(a).toEqual(b);
  });
});
