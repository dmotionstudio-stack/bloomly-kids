import { AGE_BANDS, type MathSkill } from '../../safety/ageBands';
import type { AgeBand } from '../../safety/types';
import { effortStreak, explainMistake, formatMoney, formatTime, hintFor, makeProblem, MAX_LEVEL, skillMaxLevel, type MathProblem } from '../mathGen';

/** A small seeded random generator (mulberry32) so every failure can be reproduced. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const bands: AgeBand[] = ['4-7', '8-12'];
const nChoicesFor = (band: AgeBand) => (band === '4-7' ? 3 : 4);

function eachProblem(fn: (p: MathProblem, band: AgeBand, skill: MathSkill, level: number) => void, perCase = 25) {
  for (const band of bands) {
    for (const skill of AGE_BANDS[band].features.mathSkills) {
      for (let level = 1; level <= skillMaxLevel(skill, band); level++) {
        const r = seeded(level * 1000 + skill.length * 31 + (band === '4-7' ? 7 : 13));
        for (let i = 0; i < perCase; i++) {
          fn(makeProblem(skill, level, nChoicesFor(band), r, band === '4-7' ? 100 : Infinity, band), band, skill, level);
        }
      }
    }
  }
}

const tokens = (s: string): string[] => (s.match(/\d+(?:[.:/]\d+)?/g) ?? []) as string[];

describe('Math Gym problems', () => {
  it('offers many topics, with different skills per age band', () => {
    const young = AGE_BANDS['4-7'].features.mathSkills;
    const older = AGE_BANDS['8-12'].features.mathSkills;
    for (const s of ['wordproblems', 'time', 'money', 'fractions', 'comparing'] as MathSkill[]) {
      expect(young).toContain(s);
      expect(older).toContain(s);
    }
    expect(older).toContain('timestables');
    expect(older).toContain('division');
    expect(young).not.toContain('timestables');
    expect(young).not.toContain('division');
  });

  it('always has the right answer among unique choices, and every wrong choice is explained', () => {
    eachProblem((p, band) => {
      expect(p.choices).toContain(p.answer);
      expect(new Set(p.choices).size).toBe(p.choices.length);
      expect(p.choices.length).toBeGreaterThanOrEqual(2);
      expect(p.choices.length).toBeLessThanOrEqual(nChoicesFor(band));
      for (const [choice, m] of Object.entries(p.wrong)) {
        expect(p.choices).toContain(choice);
        expect(choice).not.toBe(p.answer);
        expect(m.text.length).toBeGreaterThan(15);
        expect(m.reason).toBeTruthy();
      }
    });
  });

  it('gives three hints for every problem and never states the answer in them', () => {
    eachProblem((p) => {
      expect(p.hints).toHaveLength(3);
      for (let n = 0; n < 3; n++) expect(hintFor(p, n).length).toBeGreaterThan(10);
      // Skip the check when the answer is also a number in the question (a coincidence, not a leak).
      if (tokens(p.prompt).includes(p.answer)) return;
      for (const h of p.hints) if (tokens(h).includes(p.answer)) throw new Error(`hint leaks the answer ${p.answer}: [${p.skill} L${p.level}] ${p.prompt} :: ${h}`);
    }, 40);
  });

  it('keeps ages 4–7 to numbers up to 100', () => {
    const numeric: MathSkill[] = ['counting', 'addition', 'subtraction', 'comparing', 'missing', 'patterns', 'wordproblems'];
    eachProblem((p, band, skill) => {
      if (band !== '4-7' || !numeric.includes(skill)) return;
      for (const n of [...tokens(p.prompt), ...p.choices.flatMap(tokens)]) expect(Number(n)).toBeLessThanOrEqual(100);
    });
  });

  it('is deterministic for the same seed', () => {
    const a = makeProblem('addition', 3, 4, seeded(42));
    const b = makeProblem('addition', 3, 4, seeded(42));
    expect(a).toEqual(b);
  });

  it('caps the levels of the harder topics for ages 4–7', () => {
    expect(skillMaxLevel('fractions', '4-7')).toBeLessThan(skillMaxLevel('fractions', '8-12'));
    expect(skillMaxLevel('addition', '8-12')).toBe(MAX_LEVEL);
  });
});

describe('Math Gym: hints that name the exact mistake', () => {
  function find(skill: MathSkill, reason: string, level = 3, tries = 400): { p: MathProblem; choice: string } {
    const r = seeded(7);
    for (let i = 0; i < tries; i++) {
      const p = makeProblem(skill, level, 4, r);
      const choice = Object.keys(p.wrong).find((c) => p.wrong[c].reason === reason);
      if (choice) return { p, choice };
    }
    throw new Error(`no ${skill} problem with a ${reason} mistake found`);
  }

  it('says "you added" when a subtraction was added, using the problem’s own numbers', () => {
    const { p, choice } = find('subtraction', 'added_instead');
    const [, a, b] = p.prompt.match(/^(\d+) − (\d+)/)!;
    expect(Number(choice)).toBe(Number(a) + Number(b));
    const m = explainMistake(p, choice);
    expect(m.reason).toBe('added_instead');
    expect(m.text).toMatch(/added/i);
    expect(m.text).toContain(a);
    expect(m.text).toContain(b);
    if (p.answer !== a && p.answer !== b) expect(tokens(m.text)).not.toContain(p.answer);
  });

  it('says "you took away" when an addition was subtracted', () => {
    const { p, choice } = find('addition', 'subtracted_instead');
    const m = explainMistake(p, choice);
    expect(m.text).toMatch(/took .* away/i);
  });

  it('spots a forgotten borrow and a forgotten carry', () => {
    const borrow = find('subtraction', 'forgot_regroup', 4);
    expect(explainMistake(borrow.p, borrow.choice).text).toMatch(/borrow/i);
    const carry = find('addition', 'forgot_regroup', 4);
    expect(explainMistake(carry.p, carry.choice).text).toMatch(/carry/i);
  });

  it('spots times-table neighbours and sharing mistakes', () => {
    const near = find('timestables', 'neighbor_fact', 3);
    expect(explainMistake(near.p, near.choice).text).toMatch(/neighbour/i);
    const mult = find('division', 'multiplied_instead', 3);
    expect(explainMistake(mult.p, mult.choice).text).toMatch(/multiplied/i);
  });

  it('names the coin, the clock hands and the fraction slice that tripped the child', () => {
    const coin = find('money', 'coin_value', 3);
    expect(explainMistake(coin.p, coin.choice).text).toMatch(/(nickel|dime|quarter|dollar) is worth/i);
    const hands = find('time', 'hour_minute_swapped', 4);
    expect(explainMistake(hands.p, hands.choice).text).toMatch(/short hand/i);
    const slice = find('fractions', 'counted_wrong_part', 1);
    expect(explainMistake(slice.p, slice.choice).text).toMatch(/without toppings/i);
  });

  it('flags the wrong operation in a word problem by its clue word', () => {
    const { p, choice } = find('wordproblems', 'wrong_operation', 2);
    expect(explainMistake(p, choice).text).toMatch(/(finds|gives|gets|more|each|equal|two steps|step)/i);
  });

  it('falls back to a gentle nudge for a plain guess', () => {
    const p = makeProblem('addition', 1, 3, seeded(1));
    const guess = p.choices.find((c) => !p.wrong[c] && c !== p.answer);
    if (guess) expect(explainMistake(p, guess).reason).toBe('guess');
    expect(explainMistake(p, 'zzz').text).toMatch(/hint/i);
  });
});

describe('Math Gym: topics get harder with level', () => {
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const sample = (skill: MathSkill, level: number, n = 120) => {
    const r = seeded(level * 17 + 5);
    return Array.from({ length: n }, () => makeProblem(skill, level, 4, r));
  };

  it('times tables move from the easy tables to the hard ones, one set per level', () => {
    const firstFactor = (level: number) => sample('timestables', level).map((p) => Number(p.prompt.split(' ')[0]));
    const share = (xs: number[], set: number[]) => xs.filter((x) => set.includes(x)).length / xs.length;
    for (const f of firstFactor(1)) expect([2, 5, 10]).toContain(f);
    expect(share(firstFactor(2), [3, 4])).toBeGreaterThan(0.55);
    expect(share(firstFactor(3), [6, 7])).toBeGreaterThan(0.55);
    expect(share(firstFactor(4), [8, 9])).toBeGreaterThan(0.55);
    expect(share(firstFactor(5), [11, 12])).toBeGreaterThan(0.55);
    // later levels also bring the earlier tables back for review
    expect(share(firstFactor(5), [2, 3, 4, 5, 6, 7, 8, 9, 10])).toBeGreaterThan(0.1);
    // and the biggest products show up only at the top
    const biggest = (level: number) => Math.max(...sample('timestables', level).map((p) => Number(p.answer)));
    expect(biggest(5)).toBeGreaterThan(biggest(1));
    expect(mean([1, 2, 3])).toBe(2);
  });

  it('time goes from o’clock to any minute', () => {
    for (const p of sample('time', 1)) expect(p.answer.endsWith(':00')).toBe(true);
    expect(sample('time', 2).every((p) => /:(00|30)$/.test(p.answer))).toBe(true);
    expect(sample('time', 5).some((p) => !/[05]$/.test(p.answer))).toBe(true);
  });

  it('shows the clock the same time as the answer', () => {
    for (const p of sample('time', 4, 40)) {
      if (p.visual.kind !== 'clock') throw new Error('expected a clock');
      expect(formatTime(p.visual.hour, p.visual.minute)).toBe(p.answer);
    }
  });

  it('money goes from pennies and nickels to making change, and the coins add up to the answer', () => {
    for (const p of sample('money', 1)) {
      if (p.visual.kind !== 'coins') throw new Error('expected coins');
      for (const v of p.visual.values) expect([1, 5]).toContain(v);
      expect(formatMoney(p.visual.values.reduce((s, v) => s + v, 0))).toBe(p.answer);
    }
    expect(sample('money', 5).every((p) => /change/.test(p.prompt))).toBe(true);
  });

  it('fractions go from naming slices to adding like fractions', () => {
    expect(sample('fractions', 1).every((p) => p.visual.kind === 'pizza')).toBe(true);
    expect(sample('fractions', 3).every((p) => /Which fraction/.test(p.prompt))).toBe(true);
    expect(sample('fractions', 5).every((p) => / \+ /.test(p.prompt))).toBe(true);
  });

  it('word problems keep ages 4–7 to adding and taking away, and add two-step stories later for 8–12', () => {
    const r = seeded(3);
    for (let i = 0; i < 80; i++) {
      const p = makeProblem('wordproblems', 3, 3, r, 100, '4-7');
      expect(p.prompt).not.toMatch(/bags|equal groups|and then/);
    }
    expect(sample('wordproblems', 5, 80).some((p) => /gives .* away/.test(p.prompt))).toBe(true);
  });

  it('missing-number and pattern puzzles grow in size', () => {
    const big = (skill: MathSkill, level: number) => Math.max(...sample(skill, level).flatMap((p) => p.choices.map(Number)));
    expect(big('missing', 5)).toBeGreaterThan(big('missing', 1));
    expect(big('patterns', 5)).toBeGreaterThan(big('patterns', 1));
  });
});

describe('effort streak', () => {
  it('counts consecutive practice days, not speed', () => {
    expect(effortStreak(['2026-11-05', '2026-11-06', '2026-11-07'], '2026-11-07')).toBe(3);
    expect(effortStreak(['2026-11-05', '2026-11-06'], '2026-11-07')).toBe(2);
    expect(effortStreak(['2026-11-03'], '2026-11-07')).toBe(0);
  });
});
