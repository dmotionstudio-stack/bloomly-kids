import {
  fixSentence,
  ingOf,
  pastRule,
  pastTenseOf,
  pluralOf,
  pluralRule,
  posOf,
  sentenceSlip,
  syllableChunks,
  thirdPersonOf,
  wordsWithPos,
} from '../grammar';

describe('plurals', () => {
  it.each([
    ['cat', 'cats'],
    ['box', 'boxes'],
    ['bus', 'buses'],
    ['dish', 'dishes'],
    ['church', 'churches'],
    ['baby', 'babies'],
    ['toy', 'toys'],
    ['hero', 'heroes'],
    ['child', 'children'],
    ['mouse', 'mice'],
  ])('%s -> %s', (w, p) => expect(pluralOf(w)).toBe(p));

  it('names the rule', () => {
    expect(pluralRule('box')).toBe('es');
    expect(pluralRule('baby')).toBe('ies');
    expect(pluralRule('child')).toBe('irregular');
    expect(pluralRule('cat')).toBe('s');
  });
});

describe('verb endings', () => {
  it.each([
    ['walk', 'walked'],
    ['bake', 'baked'],
    ['hop', 'hopped'],
    ['cry', 'cried'],
    ['play', 'played'],
    ['go', 'went'],
    ['run', 'ran'],
  ])('past of %s is %s', (w, p) => expect(pastTenseOf(w)).toBe(p));

  it('names the rule', () => {
    expect(pastRule('go')).toBe('irregular');
    expect(pastRule('hop')).toBe('double');
    expect(pastRule('bake')).toBe('d');
    expect(pastRule('cry')).toBe('ied');
  });

  it('third person and -ing', () => {
    expect(thirdPersonOf('go')).toBe('goes');
    expect(thirdPersonOf('try')).toBe('tries');
    expect(thirdPersonOf('jump')).toBe('jumps');
    expect(ingOf('bake')).toBe('baking');
    expect(ingOf('hop')).toBe('hopping');
    expect(ingOf('play')).toBe('playing');
  });
});

describe('parts of speech', () => {
  it('finds the verbs and nouns of a simple sentence', () => {
    const s = 'The happy dog runs quickly';
    expect(wordsWithPos(s, 'verb')).toContain('runs');
    expect(wordsWithPos(s, 'noun')).toContain('dog');
    expect(wordsWithPos(s, 'adjective')).toContain('happy');
    expect(wordsWithPos(s, 'adverb')).toContain('quickly');
  });

  it('does not guess about words it does not know', () => {
    expect(posOf('zzyzx')).toEqual([]);
  });
});

describe('sentence fixing', () => {
  it('adds capital, I and an end mark without changing words', () => {
    expect(fixSentence('i like my dog')).toBe('I like my dog.');
    expect(fixSentence('where is the cat')).toBe('Where is the cat?');
  });

  it('names the slip', () => {
    expect(sentenceSlip('i like my dog.', 'i like my dog')).toBe('missing_capital');
    expect(sentenceSlip('I like my dog', 'i like my dog')).toBe('missing_punctuation');
    expect(sentenceSlip('I like my dog.', 'i like my dog')).toBeNull();
  });
});

describe('syllable chunks', () => {
  it.each(['rabbit', 'because', 'cake', 'banana', 'elephant', 'a', 'strength', 'beautiful'])('%s joins back together', (w) => {
    const parts = syllableChunks(w);
    expect(parts.join('')).toBe(w);
    expect(parts.every(Boolean)).toBe(true);
  });
});
