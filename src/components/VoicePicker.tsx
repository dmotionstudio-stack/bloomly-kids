/**
 * Lets a parent choose Bloom's voice from the natural-sounding voices on this
 * device, hearing a sample of each. Natural (neural/premium) voices are listed
 * first; basic robotic voices are hidden unless nothing better exists.
 */
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { guide, type VoiceStyle } from '../character/persona';
import { speak, useVoices } from '../lib/voice';
import { pickVoice } from '../lib/voicePick';
import type { AgeBand } from '../safety/types';
import { colors, font, fonts, radius } from '../theme';
import { Chip, P, styles } from './ui';

const SAMPLE = `Hi! I'm ${guide.name}. Let's explore Bloomly Hollow together. What are you curious about today?`;

export function VoicePicker({
  style,
  voiceId,
  band,
  onChange,
}: {
  style: VoiceStyle;
  voiceId: string | null;
  band: AgeBand;
  onChange: (style: VoiceStyle, voiceId: string | null) => void;
}) {
  const all = useVoices();
  const matching = all.filter((v) => v.gender === style || (v.gender === 'unknown' && v.natural));
  const natural = matching.filter((v) => v.natural);
  const shown = (natural.length ? natural : matching).slice(0, 8);
  const auto = pickVoice(all, style);
  const hasNatural = all.some((v) => v.natural);

  function choose(nextStyle: VoiceStyle, id: string | null) {
    onChange(nextStyle, id);
    speak(SAMPLE, { band, style: nextStyle, voiceId: id });
  }

  return (
    <View style={{ gap: 10 }}>
      <View style={styles.row}>
        {(Object.keys(guide.voice.styles) as VoiceStyle[]).map((v) => (
          <Chip key={v} label={`${v === 'girl' ? '👧' : '👦'} ${guide.voice.styles[v].label}`} selected={style === v} onPress={() => choose(v, null)} />
        ))}
      </View>

      <Row
        title={`Best match${auto ? `: ${auto.label}` : ''}`}
        detail="Automatically uses the most natural voice on this device"
        selected={voiceId === null}
        onPress={() => choose(style, null)}
      />
      {shown.map((v) => (
        <Row
          key={v.identifier}
          title={v.label}
          detail={[v.natural ? '✨ Natural' : 'Basic', v.child ? '🧒 young voice' : '', v.language].filter(Boolean).join(' · ')}
          selected={voiceId === v.identifier}
          onPress={() => choose(style, v.identifier)}
        />
      ))}
      {!shown.length && <P soft>No English voices found on this device yet.</P>}

      {!hasNatural && (
        <View style={s.tip}>
          <Text style={s.tipTitle}>Only basic voices on this device</Text>
          <Text style={s.tipText}>{naturalVoiceTip()}</Text>
        </View>
      )}
    </View>
  );
}

function Row({ title, detail, selected, onPress }: { title: string; detail: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${title}. ${detail}. Tap to choose and hear it.`}
      onPress={onPress}
      style={[s.row, selected && s.rowOn]}
    >
      <Text style={s.radio}>{selected ? '🔘' : '⚪'}</Text>
      <View style={{ flex: 1 }}>
        <Text style={s.title}>{title}</Text>
        <Text style={s.detail}>{detail}</Text>
      </View>
      <Text style={s.play}>▶</Text>
    </Pressable>
  );
}

function naturalVoiceTip(): string {
  if (Platform.OS === 'ios') return 'On iPhone or iPad: Settings → Accessibility → Spoken Content → Voices → English, then download a voice marked Enhanced or Premium (for example Ava or Zoe). It will show up here.';
  if (Platform.OS === 'android') return 'On Android: Settings → Accessibility → Text-to-speech → Speech Services by Google → Install voice data, then pick an English voice. It will show up here.';
  return 'In the browser, Microsoft Edge has very natural "Online (Natural)" voices, including a young voice called Ana. Chrome has Google voices. Open the app in Edge or Chrome for a more human voice.';
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius, borderWidth: 2, borderColor: colors.line, backgroundColor: '#fff' },
  rowOn: { borderColor: colors.primary, backgroundColor: '#EAF6EE' },
  radio: { fontSize: 18 },
  title: { fontFamily: fonts.heavy, fontSize: font.body, color: colors.ink },
  detail: { fontFamily: fonts.body, fontSize: 14, color: colors.inkSoft },
  play: { fontSize: 18, color: colors.primaryDark },
  tip: { backgroundColor: '#FFF7E0', borderRadius: radius, padding: 12, gap: 4 },
  tipTitle: { fontFamily: fonts.heavy, fontSize: font.small, color: colors.ink },
  tipText: { fontFamily: fonts.body, fontSize: 14, color: colors.ink, lineHeight: 20 },
});
