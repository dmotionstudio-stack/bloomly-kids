import { guide } from '../../character/persona';
import { pickVoice, type SystemVoice } from '../voicePick';

const girl = guide.voice.styles.girl;
const boy = guide.voice.styles.boy;

const chrome: SystemVoice[] = [
  { identifier: 'Microsoft David - English (United States)', name: 'Microsoft David - English (United States)', language: 'en-US' },
  { identifier: 'Microsoft Zira - English (United States)', name: 'Microsoft Zira - English (United States)', language: 'en-US' },
  { identifier: 'Google UK English Female', name: 'Google UK English Female', language: 'en-GB' },
  { identifier: 'Google UK English Male', name: 'Google UK English Male', language: 'en-GB' },
  { identifier: 'Google Deutsch', name: 'Google Deutsch', language: 'de-DE' },
];

describe('kid voice picking', () => {
  it('picks a female voice for the girl and a male voice for the boy', () => {
    expect(pickVoice(chrome, girl, false)?.name).toMatch(/Zira/);
    expect(pickVoice(chrome, boy, true)?.name).toMatch(/David|Male/);
  });

  it('never gives the boy a voice named "Female"', () => {
    const onlyGoogle = chrome.filter((v) => v.name.startsWith('Google'));
    expect(pickVoice(onlyGoogle, boy, true)?.name).toBe('Google UK English Male');
  });

  it('prefers iOS enhanced voices in the child’s region', () => {
    const ios: SystemVoice[] = [
      { identifier: 'com.apple.voice.compact.en-AU.Karen', name: 'Karen', language: 'en-AU', quality: 'Default' },
      { identifier: 'com.apple.voice.enhanced.en-US.Samantha', name: 'Samantha', language: 'en-US', quality: 'Enhanced' },
      { identifier: 'com.apple.voice.compact.en-US.Aaron', name: 'Aaron', language: 'en-US', quality: 'Default' },
    ];
    expect(pickVoice(ios, girl, false)?.name).toBe('Samantha');
    expect(pickVoice(ios, boy, true)?.name).toBe('Aaron');
  });

  it('falls back to gender words in Android voice ids, or to the system default', () => {
    const android: SystemVoice[] = [
      { identifier: 'en-gb-x-gbb#male_1-local', name: 'en-gb-x-gbb#male_1-local', language: 'en-GB' },
      { identifier: 'en-gb-x-gba#female_1-local', name: 'en-gb-x-gba#female_1-local', language: 'en-GB' },
    ];
    expect(pickVoice(android, boy, true)?.identifier).toContain('#male');
    expect(pickVoice(android, girl, false)?.identifier).toContain('#female');
    expect(pickVoice([{ identifier: 'x', name: 'Voice 1', language: 'en-US' }], girl, false)).toBeNull();
    expect(pickVoice([], girl, false)).toBeNull();
  });
});
