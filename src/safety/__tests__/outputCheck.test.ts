import { checkOutput, trimToWords } from '../outputCheck';

describe('output check', () => {
  it('passes a gentle, short answer unchanged', () => {
    const text = 'The sky looks blue because sunlight bounces off tiny bits of air!';
    expect(checkOutput(text, '4-7', 'ask')).toEqual({ ok: true, text, problems: [], trimmed: false });
  });

  it('blocks links because there is no web browsing', () => {
    for (const t of ['Visit https://example.com', 'Look at www.kids.org', 'Try coolfacts.com']) {
      const v = checkOutput(t, '8-12', 'ask');
      expect(v.ok).toBe(false);
      expect(v.problems).toContain('link');
    }
  });

  it('blocks the guide asking for personal details', () => {
    const v = checkOutput('Fun! Where do you live?', '8-12', 'ask');
    expect(v.problems).toEqual(['asks_personal_info']);
    expect(v.text).not.toMatch(/where do you live/i);
  });

  it('blocks secrecy from parents', () => {
    const v = checkOutput("Let's keep this a secret, okay?", '4-7', 'create');
    expect(v.problems).toContain('secrecy');
  });

  it('blocks unsafe words, with stricter rules for 4–7', () => {
    expect(checkOutput('Soldiers marched in the war.', '4-7', 'ask').ok).toBe(false);
    expect(checkOutput('Soldiers marched in the war.', '8-12', 'ask').ok).toBe(true);
    expect(checkOutput('He drank beer.', '8-12', 'story').problems).toContain('adult');
  });

  it('stops Homework Helper from handing over the answer', () => {
    const v = checkOutput('Great job! The answer is 12.', '8-12', 'homework');
    expect(v.ok).toBe(false);
    expect(v.problems).toEqual(['gives_homework_answer']);
    expect(v.text).toMatch(/together/);
    // The same sentence is fine outside homework (e.g. a quiz reveal in Ask Anything).
    expect(checkOutput('The answer is 12.', '8-12', 'ask').ok).toBe(true);
  });

  it('lets Socratic coaching through', () => {
    const v = checkOutput('What if you start at 7 and count up 5 hops on the number line?', '4-7', 'homework');
    expect(v.ok).toBe(true);
  });

  it('trims long answers to the age band limit at a sentence', () => {
    const long = Array.from({ length: 30 }, (_, i) => `Sentence number ${i} is here.`).join(' ');
    const young = checkOutput(long, '4-7', 'ask');
    expect(young.ok).toBe(true);
    expect(young.trimmed).toBe(true);
    expect(young.text.split(/\s+/).length).toBeLessThanOrEqual(55);
    expect(young.text.endsWith('.')).toBe(true);
    const older = checkOutput(long, '8-12', 'ask');
    expect(older.text.split(/\s+/).length).toBeGreaterThan(young.text.split(/\s+/).length);
  });

  it('treats empty output as a failure', () => {
    expect(checkOutput('   ', '4-7', 'ask').ok).toBe(false);
  });

  it('adds an ellipsis when there is no sentence break to cut at', () => {
    expect(trimToWords('one two three four', 2)).toEqual({ text: 'one two…', trimmed: true });
  });
});
