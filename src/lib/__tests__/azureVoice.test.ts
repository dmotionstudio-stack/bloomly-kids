import { buildSsml, cloudVoiceById, CLOUD_VOICES, DEFAULT_CLOUD_VOICE, MAX_SPEAK_CHARS } from '../azureVoice';

describe('studio voice requests', () => {
  it('only knows reviewed voices, with a young one and both genders', () => {
    expect(CLOUD_VOICES.some((v) => v.child)).toBe(true);
    expect(cloudVoiceById(DEFAULT_CLOUD_VOICE.girl)?.gender).toBe('girl');
    expect(cloudVoiceById(DEFAULT_CLOUD_VOICE.boy)?.gender).toBe('boy');
    expect(cloudVoiceById('en-US-SomethingElseNeural')).toBeNull();
  });

  it('builds SSML for the chosen voice and falls back to the default for unknown ones', () => {
    expect(buildSsml('Hi!', 'en-US-GuyNeural')).toContain('<voice name="en-US-GuyNeural">');
    expect(buildSsml('Hi!', 'evil-voice')).toContain(`name="${DEFAULT_CLOUD_VOICE.girl}"`);
  });

  it('escapes text so it cannot inject SSML', () => {
    const ssml = buildSsml('</prosody><voice name="x">hello & <break time="9s"/>', 'en-US-AnaNeural');
    expect(ssml).not.toContain('<voice name="x">');
    expect(ssml).not.toContain('<break');
    expect(ssml).toContain('&lt;/prosody&gt;');
    expect(ssml).toContain('&amp;');
  });

  it('limits length and keeps the speed in a gentle range', () => {
    const long = buildSsml('a'.repeat(5000), 'en-US-AnaNeural');
    expect(long.match(/a+/g)!.sort((x, y) => y.length - x.length)[0].length).toBe(MAX_SPEAK_CHARS);
    expect(buildSsml('x', 'en-US-AnaNeural', 0.82)).toContain('rate="-18%"');
    expect(buildSsml('x', 'en-US-AnaNeural', 5)).toContain('rate="+30%"');
  });
});
