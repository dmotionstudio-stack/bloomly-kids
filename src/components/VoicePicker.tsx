/**
 * Lets a parent choose Bloom's voice from the natural-sounding voices on this
 * device, hearing a sample of each. Natural (neural/premium) voices are listed
 * first; basic robotic voices are hidden unless nothing better exists.
 */
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { guide, type VoiceStyle } from '../character/persona';
import { CLOUD_VOICES, DEFAULT_CLOUD_VOICE } from '../lib/azureVoice';
import { isCloudConfigured } from '../lib/supabase';
import { humanOnWeb, humanSupported, loadHuman, retryHuman as retryHumanEngine, useHumanStatus } from '../lib/human';
import { DEFAULT_KOKORO_VOICE, KOKORO_VOICES, NATIVE_KOKORO_VOICES, YOUNGER_LEVELS } from '../lib/kokoroVoices';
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
  studioOn,
  studioVoiceId,
  onStudioChange,
  humanVoice,
  onHumanChange,
  youngerVoice,
  onYoungerChange,
}: {
  style: VoiceStyle;
  voiceId: string | null;
  band: AgeBand;
  onChange: (style: VoiceStyle, voiceId: string | null) => void;
  studioOn: boolean;
  studioVoiceId: string | null;
  onStudioChange: (on: boolean, id: string | null) => void;
  humanVoice: string | null;
  onHumanChange: (id: string | null) => void;
  youngerVoice: number;
  onYoungerChange: (level: number) => void;
}) {
  const all = useVoices();
  const matching = all.filter((v) => v.gender === style || (v.gender === 'unknown' && v.natural));
  const natural = matching.filter((v) => v.natural);
  const shown = (natural.length ? natural : matching).slice(0, 8);
  const auto = pickVoice(all, style);
  const hasNatural = all.some((v) => v.natural);

  const studioList = CLOUD_VOICES.filter((v) => v.gender === style);
  const studioActive = isCloudConfigured && studioOn;

  const kokoro = useHumanStatus();
  // The phone engine ships fewer voices than the browser one.
  const humanList = KOKORO_VOICES.filter((v) => v.gender === style && (humanOnWeb || NATIVE_KOKORO_VOICES.includes(v.id)));

  /** Choose a human voice (or null for off), get the model ready, then play a sample. */
  async function chooseHuman(id: string | null) {
    onHumanChange(id);
    if (!id) return speak(SAMPLE, { band, style, voiceId: voiceId, studioVoice: null, humanVoice: null });
    try {
      await loadHuman();
      speak(SAMPLE, { band, style, studioVoice: null, humanVoice: id });
    } catch {
      /* the status line explains what went wrong */
    }
  }

  async function retryHuman() {
    try {
      await retryHumanEngine();
      speak(SAMPLE, { band, style, studioVoice: null, humanVoice: humanVoice ?? 'auto' });
    } catch {
      /* the status line explains what went wrong */
    }
  }

  const kidVoices = all.filter((v) => v.child);

  function chooseYounger(level: number) {
    onYoungerChange(level);
    // Speak the sample at the new level right away.
    speak(SAMPLE, { band, style, studioVoice: null, humanVoice: humanVoice ?? null, pitchLevel: level });
  }

  function choose(nextStyle: VoiceStyle, id: string | null) {
    // Picking a device voice means you want to hear that one, not the human voice.
    if (id !== null && humanVoice) onHumanChange(null);
    onChange(nextStyle, id);
    // Picking a device voice means you want to hear that one.
    speak(SAMPLE, { band, style: nextStyle, voiceId: id, studioVoice: null, humanVoice: null });
  }

  function chooseStudio(on: boolean, id: string | null, nextStyle: VoiceStyle = style) {
    onStudioChange(on, id);
    speak(SAMPLE, { band, style: nextStyle, studioVoice: on ? (id ?? 'auto') : null });
  }

  return (
    <View style={{ gap: 10 }}>
      <View style={styles.row}>
        {(Object.keys(guide.voice.styles) as VoiceStyle[]).map((v) => (
          <Chip
            key={v}
            label={`${v === 'girl' ? '👧' : '👦'} ${guide.voice.styles[v].label}`}
            selected={style === v}
            onPress={() => (studioActive ? (onChange(v, null), chooseStudio(true, null, v)) : choose(v, null))}
          />
        ))}
      </View>

      <View style={{ gap: 8 }}>
        <Text style={s.title}>🧒 Younger sound</Text>
        <View style={styles.row}>
          {YOUNGER_LEVELS.map((l) => (
            <Chip key={l.level} label={l.label} selected={(youngerVoice ?? 0) === l.level} onPress={() => chooseYounger(l.level)} />
          ))}
        </View>
        <Text style={s.detail}>Gently lifts the pitch of the human voice and the device voices. Kept small so it doesn’t sound like a robot or a cartoon.</Text>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={s.title}>👧 Real kid voices on this device</Text>
        {kidVoices.length ? (
          kidVoices.map((v) => (
            <Row
              key={v.identifier}
              title={`${v.label} (young ${v.gender === 'boy' ? 'boy' : 'girl'})`}
              detail={`A real child-sounding voice · ${v.language}`}
              selected={voiceId === v.identifier}
              onPress={() => choose(v.gender === 'boy' ? 'boy' : 'girl', v.identifier)}
            />
          ))
        ) : (
          <Text style={s.detail}>None found on this device. Microsoft Edge on Windows has a young girl voice called Ana. There are no child boy voices in the common voice libraries, so for a boy use “Younger sound” on a boy voice.</Text>
        )}
      </View>

      {isCloudConfigured ? (
        <View style={{ gap: 8 }}>
          <Text style={s.title}>✨ Studio voices (needs your parent account)</Text>
          <Row
            title={`Studio voice: ${studioOn ? 'on' : 'off'}`}
            detail={studioOn ? 'Bloom sounds the same on every device. Falls back to a device voice if offline.' : 'Using the voices on this device'}
            selected={studioOn}
            onPress={() => chooseStudio(!studioOn, studioVoiceId)}
          />
          {studioOn &&
            studioList.map((v) => (
              <Row
                key={v.id}
                title={v.label}
                detail={[v.child ? '🧒 young voice' : 'Natural', v.locale].join(' · ')}
                selected={(studioVoiceId ?? DEFAULT_CLOUD_VOICE[style]) === v.id}
                onPress={() => chooseStudio(true, v.id)}
              />
            ))}
        </View>
      ) : null}

      {humanSupported ? (
        <View style={{ gap: 8 }}>
          <Text style={s.title}>🧪 Human voice (beta, runs on this {humanOnWeb ? 'browser' : 'phone'})</Text>
          <Row
            title={`Human voice: ${humanVoice ? 'on' : 'off'}`}
            detail={humanVoice ? 'More natural than the built-in voices. Works offline once downloaded.' : `First use downloads ${humanOnWeb ? 'about 90 MB' : 'a few hundred MB (use Wi-Fi)'}, once. Nothing you type or hear leaves this device.`}
            selected={Boolean(humanVoice)}
            onPress={() => chooseHuman(humanVoice ? null : DEFAULT_KOKORO_VOICE[style])}
          />
          {kokoro.state === 'loading' && (
            <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
              <Text style={s.detail}>{kokoro.message}</Text>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: '#EADFCB', overflow: 'hidden' }}>
                <View style={{ height: 10, width: `${Math.round(kokoro.progress * 100)}%`, backgroundColor: colors.primary }} />
              </View>
            </View>
          )}
          {kokoro.state === 'loading' && kokoro.stalled && (
            <Text style={[s.detail, { color: colors.danger }]}>No progress for a while. Your connection may be slow or blocked. You can try again or cancel.</Text>
          )}
          {kokoro.state === 'error' && <Text style={[s.detail, { color: colors.danger }]}>{kokoro.message}</Text>}
          {(kokoro.state === 'error' || kokoro.stalled) && (
            <Row title="Try again" detail="Starts the download over" selected={false} onPress={retryHuman} />
          )}
          {kokoro.state === 'loading' && <Row title="Cancel" detail="Turn the human voice off" selected={false} onPress={() => onHumanChange(null)} />}
          <Text accessibilityLiveRegion="polite" style={s.detail}>
            Status: {kokoro.state === 'idle' ? 'not loaded yet' : kokoro.state === 'ready' ? 'ready ✅ (tap a voice to hear it)' : kokoro.state === 'loading' ? 'downloading…' : 'problem, see the message above'}
          </Text>
          {humanVoice &&
            humanList.map((v) => (
              <Row
                key={v.id}
                title={`${v.label}${v.accent === 'UK' ? ' (UK)' : ''}`}
                detail={`Voice quality grade ${v.grade} · warm young-adult voice, not a child`}
                selected={(humanVoice === 'auto' ? DEFAULT_KOKORO_VOICE[style] : humanVoice) === v.id}
                onPress={() => chooseHuman(v.id)}
              />
            ))}
        </View>
      ) : null}

      {!studioActive && <Text style={s.title}>Voices on this device</Text>}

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

      {!hasNatural && !studioActive && (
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
