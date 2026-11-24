import hw from '../../content/homework.json';
import { checkOutput } from '../../safety/outputCheck';
import {
  CONCEPT_LABELS,
  checkMath,
  detect,
  expectedAnswers,
  giveHint,
  leaksAnswer,
  parseMath,
  respond,
  startSession,
  summarize,
  type CoachSession,
} from '../homeworkCoach';

const PROBLEMS = [
  'what is 7 + 5',
  'what is 12 - 4',
  'what is 6 x 7',
  'what is 24 / 6',
  'what is the plural of box',
  'what is the plural of baby',
  'what is the past tense of hop',
  'what is the past tense of go',
  'find the verb in "The dog runs fast"',
  'fix this sentence: i like my dog',
  'how do plants make food',
  'what is the water cycle',
  'what is the capital of France',
  'what continent is Brazil in',
  'help me spell because',
  'Sam has 8 apples and gets 5 more. How many apples in all?',
];

describe('detection', () => {
  it('finds the subject and a concept from the closed list', () => {
    for (const p of PROBLEMS) {
      const d = detect(p);
      expect(Object.keys(CONCEPT_LABELS)).toContain(d.concept);
    }
  });

  it('recognises the main kinds of problem', () => {
    expect(detect('what is 7 + 5').task.kind).toBe('math');
    expect(detect('what is the plural of box').task.kind).toBe('plural');
    expect(detect('what is the past tense of hop').task.kind).toBe('past');
    expect(detect('how do plants make food').subject).toBe('science');
    expect(detect('what is the capital of France').subject).toBe('geography');
    expect(detect('fix this sentence: i like my dog').task.kind).toBe('fix');
    expect(detect('help me spell because').task.kind).toBe('spell');
    expect(detect('Sam has 8 apples and gets 5 more. How many apples in all?').task.kind).toBe('wordproblem');
  });

  it('parses math', () => {
    expect(parseMath('7 + 5')).toMatchObject({ op: '+', a: 7, b: 5 });
    expect(parseMath('9 minus 3')).toMatchObject({ op: '-' });
    expect(parseMath('what is 6 x 7')).toMatchObject({ op: '×' });
    expect(parseMath('hello')).toBeNull();
  });
});

describe('concept keys never contain what the child typed', () => {
  it('all concepts are in the curated list, whatever the text says', () => {
    for (const p of PROBLEMS) {
      const s = startSession(`${p} my name is Zorblax Quimby`, '8-12').session;
      expect(CONCEPT_LABELS).toHaveProperty(s.concept);
      expect(s.concept.toLowerCase()).not.toContain('zorblax');
      const sum = JSON.stringify(summarize(s));
      expect(sum.toLowerCase()).not.toContain('zorblax');
    }
  });
});

describe('math checking names the slip', () => {
  const add = { kind: 'math', op: '+', a: 7, b: 5 } as const;
  it('accepts the right answer', () => expect(checkMath(add, 12).verdict).toBe('correct'));
  it('spots subtracting instead of adding', () => {
    const v = checkMath(add, 2);
    expect(v.reason).toBe('subtracted_instead');
    expect(v.text).toContain('+');
  });
  it('spots adding instead of subtracting', () => {
    const v = checkMath({ kind: 'math', op: '-', a: 12, b: 4 }, 16);
    expect(v.reason).toBe('added_instead');
  });
  it('spots multiplying instead of dividing', () => {
    expect(checkMath({ kind: 'math', op: '÷', a: 6, b: 3 }, 18).reason).toBe('multiplied_instead');
  });
  it('spots off by one', () => expect(checkMath(add, 13).reason).toBe('off_by_one'));
  it('spots forgetting to carry', () => {
    expect(checkMath({ kind: 'math', op: '+', a: 28, b: 19 }, 37).reason).toBe('forgot_regroup');
  });
});

function play(problem: string, answers: string[], band: '4-7' | '8-12' = '8-12') {
  let r = startSession(problem, band);
  const replies = [r];
  for (const a of answers) {
    r = respond(r.session, a);
    replies.push(r);
  }
  return replies;
}

describe('a coaching session', () => {
  it('walks Understand, Plan, Try, Check, Explain and ends', () => {
    const rs = play('what is 7 + 5', ['it is asking me to add', 'count on from 7', '12', 'I counted on five from seven']);
    expect(rs[0].stepLabel).toContain('Understand');
    expect(rs[1].stepLabel).toContain('Plan');
    expect(rs[3].correct).toBe(true);
    expect(rs[3].stepLabel).toContain('Explain');
    expect(rs[4].session.done).toBe(true);
    expect(summarize(rs[4].session).solvedAlone).toBe(true);
  });

  it('checks a wrong answer, names the slip, and records it for the parent', () => {
    const rs = play('what is 12 - 4', ['asks me to take away', 'count back', '16']);
    const wrong = rs[3];
    expect(wrong.correct).toBe(false);
    expect(wrong.reason).toBe('added_instead');
    expect(wrong.text).toContain('added');
    expect(summarize(wrong.session).reasons).toContain('added_instead');
    expect(summarize(wrong.session).solvedAlone).toBe(false);
  });

  it('a bare answer early on is still checked', () => {
    const r = respond(startSession('what is 7 + 5', '8-12').session, '12');
    expect(r.correct).toBe(true);
  });

  it('plurals, past tense, sentence fixing and geography are checked', () => {
    expect(respond(startSession('what is the plural of box', '8-12').session, 'boxes').correct).toBe(true);
    const wrongPlural = respond(startSession('what is the plural of box', '8-12').session, 'boxs');
    expect(wrongPlural.correct).toBe(false);
    expect(wrongPlural.reason).toBe('wrong_ending');
    expect(respond(startSession('what is the past tense of hop', '8-12').session, 'hopped').correct).toBe(true);
    expect(respond(startSession('what is the past tense of go', '8-12').session, 'goed').correct).toBe(false);
    const fixed = respond(startSession('fix this sentence: i like my dog', '8-12').session, 'I like my dog.');
    expect(fixed.correct).toBe(true);
    const noCap = respond(startSession('fix this sentence: i like my dog', '8-12').session, 'i like my dog.');
    expect(noCap.correct).toBe(false);
    expect(respond(startSession('what is the capital of France', '8-12').session, 'Paris').correct).toBe(true);
    expect(respond(startSession('what is the capital of France', '8-12').session, 'Berlin').correct).toBe(false);
    expect(respond(startSession('what continent is Brazil in', '8-12').session, 'South America').correct).toBe(true);
  });

  it('checks parts of speech and explains a wrong guess', () => {
    const s0 = startSession('find the verb in "The dog runs fast"', '8-12');
    expect(respond(s0.session, 'runs').correct).toBe(true);
    const wrong = respond(s0.session, 'dog');
    expect(wrong.correct).toBe(false);
    expect(wrong.reason).toBe('wrong_part_of_speech');
    expect(wrong.text).toContain('noun');
  });

  it('science: praises ideas the child names and nudges toward missing ones', () => {
    const s = startSession('how do plants make food', '8-12').session;
    const r1 = respond(s, 'they use sunlight');
    expect(r1.correct).toBe(true);
    const r2 = respond(r1.session, 'and water and air');
    expect(r2.session.ideas.length).toBeGreaterThanOrEqual(2);
  });

  it('science: answers a common misconception gently', () => {
    const card = hw.science.find((c) => c.id === 'photosynthesis')!;
    const wrong = card.misconceptions[0].any[0];
    const r = respond(startSession('how do plants make food', '8-12').session, `I think ${wrong}`);
    expect(r.correct).toBe(false);
  });

  it('"I do not know" gets a hint, not an answer', () => {
    const r = respond(startSession('what is 7 + 5', '8-12').session, "I don't know");
    expect(r.session.hintLevel).toBe(1);
    expect(r.text).toMatch(/hint/i);
  });

  it('suggests a grown-up after repeated stuck tries', () => {
    let r = startSession('what is 12 - 4', '8-12');
    for (let i = 0; i < 4; i++) r = respond(r.session, '99');
    expect(r.needsAdult).toBe(true);
  });
});

// The most important property: no reply ever states the answer the child has not already given.
describe('the coach never gives the answer away', () => {
  const sessionsFor = (p: string, band: '4-7' | '8-12'): CoachSession => startSession(p, band).session;

  it('hint ladders never contain the answer', () => {
    for (const band of ['4-7', '8-12'] as const) {
      for (const p of PROBLEMS) {
        let s = sessionsFor(p, band);
        for (let i = 0; i < 4; i++) {
          const r = giveHint(s);
          s = r.session;
          expect(leaksAnswer(r.text, s.task, s.problem)).toBe(false);
        }
      }
    }
  });

  it('step questions and wrong-answer feedback never contain the answer', () => {
    const guesses = ['1', '2', '99', 'cats', 'xyzzy', 'Madrid', 'Africa', 'the dog', 'i like it'];
    for (const band of ['4-7', '8-12'] as const) {
      for (const p of PROBLEMS) {
        let r = startSession(p, band);
        const s0 = r.session;
        expect(leaksAnswer(r.text, s0.task, s0.problem)).toBe(false);
        for (const g of guesses) {
          r = respond(r.session, g);
          if (r.correct === true) break;
          expect(leaksAnswer(r.text, r.session.task, r.session.problem, g)).toBe(false);
        }
      }
    }
  });

  it('the guard replaces any leaking text', () => {
    const s = sessionsFor('what is 7 + 5', '8-12');
    expect(leaksAnswer('The answer is 12', s.task, s.problem)).toBe(true);
    expect(expectedAnswers(s.task)).toEqual(['12']);
  });

  it('geography clues point toward the place without naming it', () => {
    for (const g of hw.geography) {
      for (const clue of [...g.capitalClues]) expect(clue.toLowerCase()).not.toContain(g.capital.toLowerCase());
      for (const clue of [...g.continentClues]) expect(clue.toLowerCase()).not.toContain(g.continent.toLowerCase());
    }
  });
});

describe('content is child safe', () => {
  const texts: string[] = [];
  for (const c of hw.science) {
    texts.push(c.title, ...c.questions, ...c.hints);
    for (const i of c.ideas) texts.push(i.praise, i.nudge);
    for (const m of c.misconceptions) texts.push(m.nudge);
  }
  for (const g of hw.geography) texts.push(...g.capitalClues, ...g.continentClues);

  it('passes the output check', () => {
    for (const t of texts) expect(checkOutput(t, '8-12', 'homework').ok).toBe(true);
  });

  it('every coach reply passes the output check', () => {
    for (const band of ['4-7', '8-12'] as const) {
      for (const p of PROBLEMS) {
        let r = startSession(p, band);
        expect(checkOutput(r.text, band, 'homework').ok).toBe(true);
        for (let i = 0; i < 3; i++) {
          r = giveHint(r.session);
          expect(checkOutput(r.text, band, 'homework').ok).toBe(true);
        }
      }
    }
  });
});
