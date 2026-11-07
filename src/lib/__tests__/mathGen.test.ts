import { adapt, effortStreak, freshSkill, makeProblem, MAX_LEVEL } from '../mathGen';
import type { MathSkill } from '../../safety/ageBands';

describe('Math Gym', () => {
  it('always includes the right answer among unique choices', () => {
    const skills: MathSkill[] = ['counting', 'addition', 'subtraction', 'multiplication', 'division', 'fractions', 'comparing', 'missing', 'patterns'];
    for (const skill of skills) {
      for (let level = 1; level <= MAX_LEVEL; level++) {
        for (let i = 0; i < 30; i++) {
          const p = makeProblem(skill, level, 3);
          expect(p.choices).toContain(p.answer);
          expect(new Set(p.choices).size).toBe(p.choices.length);
        }
      }
    }
  });

  it('makes the new games harder at higher levels', () => {
    const biggest = (skill: MathSkill, level: number) => {
      let m = 0;
      for (let i = 0; i < 200; i++) m = Math.max(m, ...makeProblem(skill, level, 3).choices.map(Number));
      return m;
    };
    for (const skill of ['comparing', 'missing', 'patterns'] as MathSkill[]) {
      expect(biggest(skill, 5)).toBeGreaterThan(biggest(skill, 1));
    }
  });

  it('never shows ages 4–7 a number over 100, and always has exactly one right answer', () => {
    for (let i = 0; i < 200; i++) {
      const p = makeProblem('comparing', 5, 2, Math.random, 100);
      expect(p.choices.map(Number).every((n) => n <= 100)).toBe(true);
      expect(p.choices).toHaveLength(2);
      expect(new Set(p.choices).size).toBe(2);
    }
  });

  it('writes missing-number and pattern prompts the child can solve', () => {
    const missing = makeProblem('missing', 2, 3, () => 0.5);
    expect(missing.prompt).toMatch(/\+ \? =/);
    const pattern = makeProblem('patterns', 1, 3, () => 0.5);
    expect(pattern.prompt).toMatch(/^What comes next\? \d+, \d+, \d+, \d+, \?$/);
    const nums = pattern.prompt.match(/\d+/g)!.map(Number);
    expect(Number(pattern.answer)).toBe(nums[3] + (nums[1] - nums[0]));
  });

  it('moves up after three right in a row and down after two misses', () => {
    let s = freshSkill();
    s = adapt(s, true);
    s = adapt(s, true);
    expect(s.level).toBe(1);
    s = adapt(s, true);
    expect(s.level).toBe(2);
    s = adapt(s, false);
    expect(s.level).toBe(2);
    s = adapt(s, false);
    expect(s.level).toBe(1);
    expect(s.attempts).toBe(5);
    expect(s.correct).toBe(3);
  });

  it('never drops below level 1', () => {
    let s = freshSkill();
    for (let i = 0; i < 5; i++) s = adapt(s, false);
    expect(s.level).toBe(1);
  });

  it('counts an effort streak of practice days, not speed', () => {
    expect(effortStreak(['2026-11-05', '2026-11-06', '2026-11-07'], '2026-11-07')).toBe(3);
    expect(effortStreak(['2026-11-05', '2026-11-06'], '2026-11-07')).toBe(2);
    expect(effortStreak(['2026-11-03'], '2026-11-07')).toBe(0);
  });
});
