import { READING_SKILLS } from '../../content/skillLabels';
import { checkOutput } from '../../safety/outputCheck';
import type { AgeBand } from '../../safety/types';
import {
  answerFeedback,
  comprehensionHints,
  describeTrouble,
  diagnoseSpelling,
  editDistance,
  lookAlikes,
  lookSimilarity,
  makePhonicsQuestion,
  makeSightQuestion,
  makeSpellingItem,
  passagesFor,
  pickPassage,
  READING_MAX_LEVEL,
  sightWordsFor,
  spellingPattern,
  spellingWordsFor,
  splitSentences,
  troubleList,
  type ReadingQuestion,
} from '../reading';
import { mentions, seeded } from './helpers';

const bands: AgeBand[] = ['4-7', '8-12'];

describe('curated reading content', () => {
  it('has words and passages at every level for both age bands', () => {
    for (const band of bands) {
      for (let level = 1; level <= READING_MAX_LEVEL.sightwords; level++) expect(sightWordsFor(band, level).length).toBeGreaterThanOrEqual(12);
      for (let level = 1; level <= READING_MAX_LEVEL.spelling; level++) expect(spellingWordsFor(band, level).length).toBeGreaterThanOrEqual(8);
      for (let level = 1; level <= READING_MAX_LEVEL.comprehension; level++) expect(passagesFor(band, level).length).toBeGreaterThanOrEqual(1);
    }
    expect(READING_SKILLS).toHaveLength(4);
  });

  it('writes a spelling sentence that really contains each word', () => {
    for (const band of bands) {
      for (let level = 1; level <= 4; level++) {
        for (const w of spellingWordsFor(band, level)) expect({ word: w.word, ok: mentions(w.sentence, w.word) }).toEqual({ word: w.word, ok: true });
      }
    }
  });

  it('keeps every passage well formed: three choices, valid answer, evidence inside the text', () => {
    const ids = new Set<string>();
    for (const band of bands) {
      for (const p of passagesFor(band)) {
        ids.add(p.id);
        const sentences = splitSentences(p.text);
        expect(p.questions.length).toBeGreaterThanOrEqual(3);
        for (const q of p.questions) {
          expect(q.choices).toHaveLength(3);
          expect(new Set(q.choices).size).toBe(3);
          expect(q.answer).toBeGreaterThanOrEqual(0);
          expect(q.answer).toBeLessThan(3);
          expect(q.evidence).toBeGreaterThanOrEqual(0);
          expect(q.evidence).toBeLessThan(sentences.length);
        }
        // every passage mixes a literal question with an inference or vocabulary one
        expect(p.questions.some((q) => q.kind === 'literal')).toBe(true);
        expect(p.questions.some((q) => q.kind !== 'literal')).toBe(true);
      }
    }
    expect(ids.size).toBeGreaterThanOrEqual(10);
  });

  it('keeps passages for ages 4–7 short and simple', () => {
    for (const p of passagesFor('4-7')) {
      for (const s of splitSentences(p.text)) expect(s.split(/\s+/).length).toBeLessThanOrEqual(14);
    }
  });

  it('passes the same safety check as everything Bloom says (no unsafe words, links or secrets)', () => {
    for (const band of bands) {
      const texts: string[] = [];
      for (const p of passagesFor(band)) texts.push(p.title, p.text, ...p.questions.flatMap((q) => [q.q, ...q.choices]));
      for (let level = 1; level <= 4; level++) {
        for (const w of spellingWordsFor(band, level)) texts.push(w.sentence, w.word);
        texts.push(sightWordsFor(band, level).join(', '));
      }
      for (const t of texts) {
        const v = checkOutput(t, band, 'story');
        expect({ band, t, problems: v.problems }).toEqual({ band, t, problems: [] });
      }
    }
  });

  it('splits sentences around titles like Mr. without breaking them', () => {
    const s = splitSentences('Every morning, Mr. Lee found a book. On Tuesday, he left a note. Dr. Kim smiled!');
    expect(s).toEqual(['Every morning, Mr. Lee found a book.', 'On Tuesday, he left a note.', 'Dr. Kim smiled!']);
    expect(splitSentences('One two. Three four!')).toHaveLength(2);
  });
});

function checkQuestion(q: ReadingQuestion, nChoices: number) {
  expect(q.choices).toContain(q.answer);
  expect(new Set(q.choices).size).toBe(q.choices.length);
  expect(q.choices.length).toBe(nChoices);
  for (const [choice, m] of Object.entries(q.wrong)) {
    expect(q.choices).toContain(choice);
    expect(choice).not.toBe(q.answer);
    expect(m.text.length).toBeGreaterThan(20);
  }
  expect(q.hints).toHaveLength(3);
  // hints never state the answer (unless it is already in the question). For sight words the answer is the word
  // being listened to, so only a quoted copy of it would count as giving it away.
  for (const h of q.hints) {
    const leaks = q.skill === 'sightwords' ? h.includes(`"${q.answer}"`) : !mentions(q.prompt, q.answer) && mentions(h, q.answer);
    if (leaks) throw new Error(`hint leaks the answer "${q.answer}": ${q.prompt} :: ${h}`);
  }
}

describe('phonics and word parts', () => {
  it('builds well-formed questions at every level for both age bands', () => {
    for (const band of bands) {
      for (let level = 1; level <= READING_MAX_LEVEL.phonics; level++) {
        const r = seeded(level * 11 + (band === '4-7' ? 1 : 2));
        for (let i = 0; i < 40; i++) checkQuestion(makePhonicsQuestion(band, level, r), 3);
      }
    }
  });

  it('teaches different things to each age band', () => {
    const r = seeded(5);
    expect(makePhonicsQuestion('4-7', 1, r).prompt).toMatch(/start with/);
    expect(makePhonicsQuestion('4-7', 2, r).prompt).toMatch(/rhymes/);
    expect(makePhonicsQuestion('4-7', 3, r).answer.length).toBeGreaterThanOrEqual(2); // digraphs and blends
    expect(makePhonicsQuestion('4-7', 4, r).prompt).toMatch(/LONG/);
    expect(makePhonicsQuestion('8-12', 1, r).prompt).toMatch(/syllables/);
    expect(makePhonicsQuestion('8-12', 2, r).prompt).toMatch(/prefix/);
    expect(makePhonicsQuestion('8-12', 3, r).prompt).toMatch(/suffix/);
    expect(makePhonicsQuestion('8-12', 4, r).prompt).toMatch(/root/);
  });

  it('never offers a rhyme that does not rhyme, or a wrong answer that does', () => {
    const r = seeded(9);
    for (let i = 0; i < 60; i++) {
      const q = makePhonicsQuestion('4-7', 2, r);
      const target = q.prompt.match(/"(\w+)"/)![1];
      const end = (w: string) => w.replace(/^[^aeiou]*/, '');
      expect(end(q.answer)).toBe(end(target));
      for (const c of Object.keys(q.wrong)) expect(end(c)).not.toBe(end(target));
    }
  });

  it('names the sound or beat that was missed', () => {
    const r = seeded(2);
    const q = makePhonicsQuestion('4-7', 1, r);
    const wrong = Object.values(q.wrong)[0];
    expect(wrong.reason).toBe('wrong_sound');
    expect(wrong.text).toMatch(/first sound/);
    const syl = makePhonicsQuestion('8-12', 1, r);
    expect(Object.values(syl.wrong)[0].reason).toBe('wrong_count');
    expect(Object.values(syl.wrong)[0].text).toMatch(/clap/i);
  });
});

describe('sight words', () => {
  it('looks closer at words that are easy to mix up', () => {
    expect(editDistance('kitten', 'sitting')).toBe(3);
    expect(editDistance('same', 'same')).toBe(0);
    expect(lookSimilarity('there', 'their')).toBeGreaterThan(lookSimilarity('there', 'mother'));
    const pool = sightWordsFor('4-7', 3);
    const near = lookAlikes('there', pool, 2, seeded(1));
    expect(near).toHaveLength(2);
    expect(near).not.toContain('there');
    for (const w of near) expect(lookSimilarity('there', w)).toBeGreaterThan(lookSimilarity('there', 'mother') - 3);
  });

  it('asks which word was heard, with look-alikes as the wrong choices', () => {
    for (const band of bands) {
      for (let level = 1; level <= 4; level++) {
        const r = seeded(level * 3);
        for (let i = 0; i < 30; i++) {
          const q = makeSightQuestion(band, level, r);
          checkQuestion(q, 3);
          expect(q.spoken).toBe(q.answer);
          expect(Object.values(q.wrong).every((m) => m.reason === 'look_alike')).toBe(true);
          expect(sightWordsFor(band, level).map((w) => w.toLowerCase())).toContain(q.answer);
        }
      }
    }
  });
});

describe('spelling checks', () => {
  const cases: [string, string, string | undefined, RegExp | null][] = [
    ['cat', 'cat', undefined, null],
    ['CAT', 'cat', undefined, null],
    ['ct', 'cat', 'missing_letter', /left a letter out in the middle/],
    ['ca', 'cat', 'missing_letter', /at the end/],
    ['at', 'cat', 'missing_letter', /at the start/],
    ['catt', 'cat', 'extra_letter', /one letter too many/],
    ['cta', 'cat', 'swapped_letters', /swapped/],
    ['recieve', 'receive', 'swapped_letters', /swapped/],
    ['beleive', 'believe', 'swapped_letters', /swapped/],
    ['cot', 'cat', 'wrong_vowel', /vowel in the middle/],
    ['definately', 'definitely', 'wrong_vowel', /vowel/],
    ['seperate', 'separate', 'wrong_vowel', /vowel/],
    ['cap', 'cat', 'wrong_letter', /One letter is not right/],
    ['necesary', 'necessary', 'missing_letter', /left a letter out/],
    ['c', 'cat', 'missing_letter', /missing/],
    ['', 'cat', 'missing_letter', /have a try/],
    ['dxg', 'cat', 'wrong_letter', /right place/],
  ];

  it.each(cases)('diagnoses "%s" for "%s"', (attempt, target, reason, text) => {
    const res = diagnoseSpelling(attempt, target);
    if (reason === undefined) {
      expect(res.correct).toBe(true);
      return;
    }
    expect(res.correct).toBe(false);
    expect(res.reason).toBe(reason);
    expect(res.text).toMatch(text!);
  });

  it('points to where the slip is without writing the word out', () => {
    expect(diagnoseSpelling('ct', 'cat').position).toBe(1);
    expect(diagnoseSpelling('cot', 'cat').position).toBe(1);
    for (const [attempt, target] of [['recieve', 'receive'], ['seperate', 'separate'], ['necesary', 'necessary'], ['frend', 'friend']]) {
      expect(diagnoseSpelling(attempt, target).text.toLowerCase()).not.toContain(target);
    }
  });

  it('shows more of the word at each step', () => {
    expect(spellingPattern('cat', 0)).toBe('_ _ _');
    expect(spellingPattern('cat', 1)).toBe('c _ _');
    expect(spellingPattern('cat', 2)).toBe('c _ t');
    expect(spellingPattern('friend', 2)).toBe('f _ _ _ _ d');
  });

  it('builds a spelling item with letter tiles, hints that hide the word, and no immediate repeats', () => {
    for (const band of bands) {
      for (let level = 1; level <= 4; level++) {
        const r = seeded(level + 20);
        const recent: string[] = [];
        // as many picks as there are words: each one must be new, and the last one has exactly one word left
        for (let i = 0; i < spellingWordsFor(band, level).length; i++) {
          const item = makeSpellingItem(band, level, r, recent);
          expect(recent).not.toContain(item.word);
          recent.push(item.word);
          const letters = item.word.toLowerCase().split('').sort().join('');
          const tiles = [...item.tiles];
          // every letter of the word is available as a tile, plus exactly two extras
          for (const ch of item.word.toLowerCase()) tiles.splice(tiles.indexOf(ch), 1);
          expect(tiles).toHaveLength(2);
          expect(letters.length).toBe(item.word.length);
          expect(item.hints).toHaveLength(3);
          for (const h of item.hints) expect(mentions(h, item.word)).toBe(false);
          expect(mentions(item.sentence, item.word)).toBe(true);
        }
      }
    }
  });
});

describe('tricky items for the parent report', () => {
  it('describes curated keys in plain language and hides keys that are not meant to be shown', () => {
    expect(describeTrouble('spell:because')).toBe('spelling “because”');
    expect(describeTrouble('word:their')).toMatch(/sight word/);
    expect(describeTrouble('sound:sh')).toMatch(/“sh” sound/);
    expect(describeTrouble('prefix:un-')).toMatch(/prefix/);
    expect(describeTrouble('passage:quiet-garden')).toBeNull();
    expect(describeTrouble('nonsense')).toBeNull();
  });

  it('lists the most-missed items first and keeps only curated ones', () => {
    const list = troubleList({ 'spell:because': 1, 'word:their': 3, 'passage:red-kite': 9, 'sound:sh': 2, 'spell:friend': 0 }, 5);
    expect(list.map((t) => t.key)).toEqual(['word:their', 'sound:sh', 'spell:because']);
    expect(troubleList(undefined)).toEqual([]);
    expect(troubleList({ 'spell:a': 1, 'spell:b': 1, 'spell:c': 1 }, 2)).toHaveLength(2);
  });

  it('only ever contains curated words, so no child text can reach the report', () => {
    const curated = new Set<string>();
    for (const band of bands) {
      for (let level = 1; level <= 4; level++) {
        sightWordsFor(band, level).forEach((w) => curated.add(w.toLowerCase()));
        spellingWordsFor(band, level).forEach((w) => curated.add(w.word.toLowerCase()));
      }
    }
    const r = seeded(1);
    for (let i = 0; i < 40; i++) {
      for (const q of [makeSightQuestion('4-7', 1 + (i % 4), r), makeSightQuestion('8-12', 1 + (i % 4), r)]) {
        expect(curated.has(q.topic.replace('word:', ''))).toBe(true);
      }
      expect(curated.has(makeSpellingItem('8-12', 1 + (i % 4), r).topic.replace('spell:', ''))).toBe(true);
    }
  });
});

describe('reading comprehension', () => {
  const passage = passagesFor('8-12', 2).find((p) => p.id === 'quiet-garden')!;

  it('points back to the evidence when an answer is wrong, in a way that fits the question type', () => {
    const literal = answerFeedback(passage, 0, 0);
    expect(literal).toMatchObject({ correct: false, reason: 'misread_detail' });
    expect(literal.text).toMatch(/sentence 2/);
    expect(literal.text).toContain('Nora spent the whole summer');
    const inference = answerFeedback(passage, 2, 0);
    expect(inference).toMatchObject({ correct: false, reason: 'inference_gap' });
    expect(inference.text).toMatch(/not stated word for word/);
    const vocab = answerFeedback(passage, 3, 1);
    expect(vocab).toMatchObject({ correct: false, reason: 'wrong_meaning' });
  });

  it('celebrates a right answer and names where the clue was', () => {
    const ok = answerFeedback(passage, 0, 1);
    expect(ok.correct).toBe(true);
    expect(ok.text).toMatch(/Yes/);
  });

  it('has hints that say where to look but never quote the answer choices', () => {
    for (const band of bands) {
      for (const p of passagesFor(band)) {
        p.questions.forEach((q, i) => {
          const hints = comprehensionHints(p, i);
          expect(hints).toHaveLength(3);
          expect(hints[1]).toContain(`sentence ${q.evidence + 1}`);
          for (const h of hints) expect(mentions(h, q.choices[q.answer])).toBe(false);
        });
      }
    }
  });

  it('prefers passages the child has not read yet, and falls back when all are read', () => {
    const level1 = passagesFor('4-7', 1).map((p) => p.id);
    const r = seeded(4);
    expect(pickPassage('4-7', 1, r, [level1[0]]).id).toBe(level1[1]);
    expect(level1).toContain(pickPassage('4-7', 1, r, level1).id);
    expect(pickPassage('8-12', 3, r).level).toBe(3);
  });
});
