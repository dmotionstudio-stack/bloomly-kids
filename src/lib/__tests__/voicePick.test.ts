import { genderOf, isNatural, pickVoice, rankVoices, type SystemVoice } from '../voicePick';

const v = (name: string, language = 'en-US', quality?: string, identifier = name): SystemVoice => ({ name, language, quality, identifier });

const edge: SystemVoice[] = [
  v('Microsoft David - English (United States)'),
  v('Microsoft Zira - English (United States)'),
  v('Microsoft Ava Online (Natural) - English (United States)'),
  v('Microsoft Ana Online (Natural) - English (United States)'),
  v('Microsoft Andrew Online (Natural) - English (United States)'),
  v('Microsoft Guy Online (Natural) - English (United States)'),
  v('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB'),
  v('Microsoft Katja Online (Natural) - German (Germany)', 'de-DE'),
];

describe('natural voice ranking', () => {
  it('puts natural neural voices ahead of robotic ones and drops other languages', () => {
    const ranked = rankVoices(edge);
    expect(ranked.map((r) => r.label).slice(-2).sort()).toEqual(['David', 'Zira']);
    expect(ranked.every((r) => r.language.startsWith('en'))).toBe(true);
    expect(ranked[0].natural).toBe(true);
  });

  it('prefers a real young voice for the girl and a natural male voice for the boy', () => {
    expect(pickVoice(edge, 'girl')?.label).toBe('Ana');
    expect(pickVoice(edge, 'girl')?.child).toBe(true);
    expect(['Andrew', 'Guy']).toContain(pickVoice(edge, 'boy')?.label);
  });

  it('tells girl and boy voices apart, including "Female" containing "male"', () => {
    expect(genderOf(v('Google UK English Female', 'en-GB'))).toBe('girl');
    expect(genderOf(v('Google UK English Male', 'en-GB'))).toBe('boy');
    expect(genderOf(v('Google US English'))).toBe('girl');
    expect(genderOf(v('en-gb-x-gbb#male_1-local', 'en-GB'))).toBe('boy');
    expect(genderOf(v('en-gb-x-gba#female_1-local', 'en-GB'))).toBe('girl');
    expect(genderOf(v('Voice 1'))).toBe('unknown');
  });

  it('treats Apple Enhanced/Premium and Google voices as natural, novelty voices as robotic', () => {
    expect(isNatural(v('Samantha', 'en-US', 'Enhanced'))).toBe(true);
    expect(isNatural(v('Google UK English Male', 'en-GB'))).toBe(true);
    expect(isNatural(v('Zarvox'))).toBe(false);
    expect(isNatural(v('Microsoft David - English (United States)'))).toBe(false);
  });

  it('still finds a voice on a device with only basic voices, and none when there are no English voices', () => {
    const basic = [v('Microsoft David - English (United States)'), v('Microsoft Zira - English (United States)')];
    expect(pickVoice(basic, 'girl')?.label).toBe('Zira');
    expect(pickVoice(basic, 'boy')?.label).toBe('David');
    expect(pickVoice([v('Google Deutsch', 'de-DE')], 'girl')).toBeNull();
  });
});
