import { guide } from '../../character/persona';
import { respond, startSession } from '../../lib/homeworkCoach';
import { checkOutput } from '../outputCheck';
import { runGuardedTurn, type TurnRequest } from '../pipeline';

const settings = { allowedTopics: [], blockedTopics: [], helplineRegion: 'US' as const };

describe('homework answer giveaways', () => {
  it.each([
    'The sum is 12.',
    'The answer to 7 + 5 is 12.',
    'That equals 12 so you are done.',
    'The plural of box is boxes.',
    'The capital of France is Paris.',
    'The correct spelling is because.',
  ])('blocks: %s', (text) => {
    const v = checkOutput(text, '8-12', 'homework');
    expect(v.ok).toBe(false);
    expect(v.problems).toContain('gives_homework_answer');
  });

  it('still allows coaching questions', () => {
    for (const t of [
      'What do you get when you put the two groups together?',
      'Try counting on from the bigger number.',
      'Say the word slowly. How many beats do you hear?',
    ]) {
      expect(checkOutput(t, '8-12', 'homework').ok).toBe(true);
    }
  });
});

describe('the coach runs inside the guarded pipeline', () => {
  const base: Omit<TurnRequest, 'text'> = { room: 'homework', task: 'coach', band: '8-12', settings };

  it('filters unsafe child text before the engine speaks', async () => {
    let called = false;
    const r = await runGuardedTurn({ ...base, text: 'my address is 12 Oak Street' }, async () => {
      called = true;
      return 'hi';
    }, guide);
    expect(r.kind).not.toBe('answer');
    expect(called).toBe(false);
  });

  it('delivers engine text as a normal answer', async () => {
    const s = startSession('what is 7 + 5', '8-12');
    const r = await runGuardedTurn({ ...base, text: 'what is 7 + 5' }, async () => s.text, guide);
    expect(r).toMatchObject({ kind: 'answer' });
  });

  it('a wrong answer gets exact feedback, never the answer', async () => {
    const s = startSession('what is 12 - 4', '8-12').session;
    const reply = respond(s, '16');
    const r = await runGuardedTurn({ ...base, text: '16' }, async () => reply.text, guide);
    expect(r.kind).toBe('answer');
    expect(r.kind === 'answer' && r.text).toMatch(/added/);
    expect(r.kind === 'answer' && /\b8\b/.test(r.text)).toBe(false);
  });
});
