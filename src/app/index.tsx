import { Redirect, router } from 'expo-router';
import React, { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { BloomFace } from '../character/BloomFace';
import { guide, pick } from '../character/persona';
import { Screen } from '../components/ui';
import { speak } from '../lib/voice';
import type { Room } from '../safety/types';
import { useStore } from '../state/store';
import { colors, font, radius, roomInfo } from '../theme';

const ROOMS: Room[] = ['ask', 'homework', 'math', 'story', 'create', 'life'];

export default function Home() {
  const { ready, state, minutesLeft } = useStore();
  const greeting = useMemo(() => pick(guide.catchphrases.greeting), []);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (!state.consent.granted || !state.profile) return <Redirect href="/onboarding" />;

  const band = state.profile.band;
  const left = minutesLeft();
  const name = state.profile.nickname;

  return (
    <Screen>
      <View style={s.hero}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Hear ${guide.name} say hello`}
          onPress={() => state.settings.voiceOn && speak(greeting, { band })}
        >
          <BloomFace size={140} mood="happy" />
        </Pressable>
        <Text style={s.hello}>{name ? `Hi, ${name}!` : 'Hi, friend!'}</Text>
        <Text style={s.greet}>{greeting}</Text>
      </View>

      <View style={s.grid}>
        {ROOMS.map((room) => {
          const info = roomInfo[room];
          return (
            <Pressable
              key={room}
              accessibilityRole="button"
              accessibilityLabel={info.title}
              onPress={() => router.push(`/rooms/${room}`)}
              style={({ pressed }) => [s.tile, { backgroundColor: info.color, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
            >
              <Text style={s.tileEmoji}>{info.emoji}</Text>
              <Text style={s.tileTitle}>{info.title}</Text>
              <Text style={s.tileBlurb}>{info.blurb}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={s.footer}>
        {left !== null ? (
          <Text style={s.time}>🌻 {Math.max(0, Math.ceil(left))} min of play left today</Text>
        ) : (
          <View />
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="Grown-ups area" onPress={() => router.push('/parent')} style={s.parent}>
          <Text style={s.parentText}>🔒 Grown-ups</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', gap: 6, paddingTop: 8 },
  hello: { fontSize: font.big, fontWeight: '900', color: colors.ink },
  greet: { fontSize: font.body, color: colors.inkSoft, textAlign: 'center', paddingHorizontal: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  tile: {
    width: '47%',
    minWidth: 150,
    maxWidth: 260,
    flexGrow: 1,
    borderRadius: radius + 4,
    padding: 16,
    minHeight: 130,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  tileEmoji: { fontSize: 44 },
  tileTitle: { fontSize: font.body, fontWeight: '900', color: colors.ink, textAlign: 'center' },
  tileBlurb: { fontSize: font.small, color: colors.inkSoft, textAlign: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, flexWrap: 'wrap', gap: 8 },
  time: { fontSize: font.small, color: colors.inkSoft, fontWeight: '700' },
  parent: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  parentText: { fontSize: font.small, color: colors.inkSoft, fontWeight: '700' },
});
