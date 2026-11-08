import { adapt, effortStreak, freshSkill, makeProblem, MAX_LEVEL } from '../mathGen';
import type { MathSkill } from '../../safety/ageBands';

describe('Math Gym', () => {
  it('always includes the right answer among unique choices', () => {
    const skills: MathSkill[] = ['counting', 'addition', 'subtraction', 'multiplication', 'division', 'fractions'];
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
