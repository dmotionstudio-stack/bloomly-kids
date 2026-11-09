import { chunkText, DEFAULT_KOKORO_VOICE, kokoroVoiceById, KOKORO_VOICES } from '../kokoroVoices';

describe('Kokoro voices', () => {
  it('offers girl and boy voices, and the defaults exist with the right gender', () => {
    expect(KOKORO_VOICES.filter((v) => v.gender === 'girl').length).toBeGreaterThanOrEqual(2);
    expect(KOKORO_VOICES.filter((v) => v.gender === 'boy').length).toBeGreaterThanOrEqual(2);
    expect(kokoroVoiceById(DEFAULT_KOKORO_VOICE.girl)?.gender).toBe('girl');
    expect(kokoroVoiceById(DEFAULT_KOKORO_VOICE.boy)?.gender).toBe('boy');
    expect(kokoroVoiceById('not_a_voice')).toBeNull();
  });
});

describe('chunkText', () => {
  it('keeps short text as one chunk', () => {
    expect(chunkText('Hi! I am Bloom.')).toEqual(['Hi! I am Bloom.']);
  });

  it('splits on sentences without exceeding the limit or losing words', () => {
    const text = Array.from({ length: 12 }, (_, i) => `This is sentence number ${i} of the story.`).join(' ');
    const chunks = chunkText(text, 100);
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks.every((c) => c.length <= 100)).toBe(true);
    expect(chunks.join(' ')).toBe(text);
  });

  it('cuts a single very long sentence at word boundaries', () => {
    const long = 'word '.repeat(100).trim() + '.';
    const chunks = chunkText(long, 80);
    expect(chunks.every((c) => c.length <= 80)).toBe(true);
    expect(chunks.join(' ').replace(/\s+/g, ' ')).toBe(long);
  });

  it('handles empty text', () => {
    expect(chunkText('   ')).toEqual([]);
  });
});
