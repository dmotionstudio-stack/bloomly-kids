import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BloomFace } from '../character/BloomFace';
import { guide } from '../character/persona';
import { Btn } from '../components/ui';
import { speak, stopSpeaking } from '../lib/voice';
import { useStore } from '../state/store';
import { colors, font, fonts } from '../theme';

/** Shown when today's time limit is used up. Only a grown-up (PIN) can add time. */
export default function Resting() {
  const { state, minutesLeft } = useStore();
  const band = state.profile?.band ?? '4-7';

  useEffect(() => {
    if (state.settings.voiceOn) speak(guide.catchphrases.resting, { band, bedtime: true });
    return stopSpeaking;
  }, [band, state.settings.voiceOn]);

  // If a grown-up added time, go back home.
  const left = minutesLeft();
  useEffect(() => {
    if (left === null || left > 0) router.replace('/');
  }, [left]);

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.inner}>
        <BloomFace size={160} mood="sleepy" />
        <Text style={s.title}>Time to rest</Text>
        <Text style={s.body}>{guide.catchphrases.resting}</Text>
        <Text style={s.ideas}>Some fun things to do away from the screen: draw on paper, build a fort, look for bugs outside, or read a book with someone.</Text>
        <Btn label="🔒 Grown-up: add time" kind="calm" onPress={() => router.push('/parent')} />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.night },
  inner: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16, maxWidth: 560, alignSelf: 'center' },
  title: { fontSize: font.big, fontFamily: fonts.heavy, color: colors.nightInk },
  body: { fontSize: font.body, color: colors.nightInk, textAlign: 'center', lineHeight: 26 },
  ideas: { fontSize: font.small, color: '#99A3CC', textAlign: 'center', lineHeight: 22 },
});
