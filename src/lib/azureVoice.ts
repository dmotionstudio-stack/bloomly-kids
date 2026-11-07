/**
 * Studio voices from Azure AI Speech. Pure code, shared with the `speak` Edge
 * Function (copied by `npm run sync:edge`), so the server and the app agree on
 * which voices exist and how text becomes SSML.
 *
 * Only an allowlisted voice name is ever sent to Azure, and the text is
 * XML-escaped, so a tampered app cannot inject SSML or pick an unreviewed voice.
 * TODO(real-character): add the real Bloomly Hollow voice here (e.g. an Azure
 * custom neural voice, or ElevenLabs behind the same function).
 */
export type CloudVoiceGender = 'girl' | 'boy';

export interface CloudVoice {
  id: string;
  label: string;
  gender: CloudVoiceGender;
  /** A real young-sounding voice, not an adult voice made higher. */
  child: boolean;
  locale: string;
}

export const CLOUD_VOICES: CloudVoice[] = [
  { id: 'en-US-AnaNeural', label: 'Ana', gender: 'girl', child: true, locale: 'en-US' },
  { id: 'en-GB-MaisieNeural', label: 'Maisie', gender: 'girl', child: true, locale: 'en-GB' },
  { id: 'en-US-AvaMultilingualNeural', label: 'Ava', gender: 'girl', child: false, locale: 'en-US' },
  { id: 'en-US-JennyNeural', label: 'Jenny', gender: 'girl', child: false, locale: 'en-US' },
  { id: 'en-US-AndrewNeural', label: 'Andrew', gender: 'boy', child: false, locale: 'en-US' },
  { id: 'en-US-GuyNeural', label: 'Guy', gender: 'boy', child: false, locale: 'en-US' },
  { id: 'en-US-BrianNeural', label: 'Brian', gender: 'boy', child: false, locale: 'en-US' },
];

export const DEFAULT_CLOUD_VOICE: Record<CloudVoiceGender, string> = {
  girl: 'en-US-AnaNeural',
  boy: 'en-US-AndrewNeural',
};

export const MAX_SPEAK_CHARS = 700;

export function cloudVoiceById(id: string | null | undefined): CloudVoice | null {
  return CLOUD_VOICES.find((v) => v.id === id) ?? null;
}

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** rate: 1.0 is normal speed. Bedtime passes a lower rate. */
export function buildSsml(text: string, voiceId: string, rate = 1): string {
  const voice = cloudVoiceById(voiceId) ?? cloudVoiceById(DEFAULT_CLOUD_VOICE.girl)!;
  const clean = escapeXml(text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, MAX_SPEAK_CHARS));
  const pct = Math.round((Math.min(1.3, Math.max(0.6, rate)) - 1) * 100);
  return (
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${voice.locale}">` +
    `<voice name="${voice.id}"><prosody rate="${pct >= 0 ? '+' : ''}${pct}%">${clean}</prosody></voice></speak>`
  );
}
