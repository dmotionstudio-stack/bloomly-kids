import { Redirect, router } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { AnimatedBloom } from '../character/AnimatedBloom';
import { guide, pick } from '../character/persona';
import { Meadow } from '../components/Meadow';
import { Screen } from '../components/ui';
import { STICKERS } from '../content/stickers';
import { tap } from '../lib/fun';
import { speak } from '../lib/voice';
import type { Room } from '../safety/types';
import { useStore } from '../state/store';
import { colors, font, fonts, radius, roomInfo } from '../theme';

const ROOMS: Room[] = ['ask', 'homework', 'math', 'story', 'reading', 'create', 'life'];
/** Each tile leans a little, like stickers on a page. */
const TILT = ['-2deg', '2deg', '1.5deg', '-1.5deg', '1deg', '-1deg', '2deg'];

export default function Home() {
  const { ready, state, minutesLeft } = useStore();
  const greeting = useMemo(() => pick(guide.catchphrases.greeting), []);
  const [bubble, setBubble] = useState<string | null>(null);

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
  const stickerCount = Object.keys(state.progress.stickers ?? {}).length;

  return (
    <View style={{ flex: 1 }}>
      <Meadow />
      <Screen bg="transparent">
        <View style={s.hero}>
          <View style={s.bubble}>
            <Text style={s.hello}>{name ? `Hi, ${name}!` : 'Hi, friend!'}</Text>
            <Text style={s.greet}>{bubble ?? greeting}</Text>
            <View style={s.bubbleTail} />
          </View>
          <AnimatedBloom size={150} band={band} voiceOn={state.settings.voiceOn} onTap={setBubble} />
          <Text style={s.tapHint}>Tap {guide.name}!</Text>
        </View>

        <View style={s.grid}>
          {ROOMS.map((room, i) => (
            <RoomTile key={room} room={room} tilt={TILT[i]} onPress={() => router.push(`/rooms/${room}`)} speakName={() => state.settings.voiceOn && speak(roomInfo[room].title, { band })} />
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`My sticker book, ${stickerCount} stickers`}
          onPress={() => {
            tap();
            router.push('/stickers');
          }}
          style={({ pressed }) => [s.stickerBtn, pressed && { transform: [{ scale: 0.97 }] }]}
        >
          <Text style={s.stickerEmoji}>🌟</Text>
          <Text style={s.stickerText}>
            My Sticker Book · {stickerCount}/{STICKERS.length}
          </Text>
        </Pressable>

        <View style={s.footer}>
          {left !== null ? <Text style={s.time}>🌻 {Math.max(0, Math.ceil(left))} min of play left today</Text> : <View />}
          <Pressable accessibilityRole="button" accessibilityLabel="Grown-ups area" onPress={() => router.push('/parent')} style={s.parent}>
            <Text style={s.parentText}>🔒 Grown-ups</Text>
          </Pressable>
        </View>
      </Screen>
    </View>
  );
}

function RoomTile({ room, tilt, onPress, speakName }: { room: Room; tilt: string; onPress: () => void; speakName: () => void }) {
  const info = roomInfo[room];
  const scale = useRef(new Animated.Value(1)).current;
  const pressIn = () => {
    tap();
    speakName();
    Animated.spring(scale, { toValue: 0.92, useNativeDriver: true, speed: 40 }).start();
  };
  const pressOut = () => Animated.spring(scale, { toValue: 1, friction: 3, tension: 120, useNativeDriver: true }).start();
  return (
    <Animated.View style={[s.tileWrap, { transform: [{ scale }, { rotate: tilt }] }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={info.title} onPressIn={pressIn} onPressOut={pressOut} onPress={onPress} style={[s.tile, { backgroundColor: info.color }]}>
        <View style={s.emojiBadge}>
          <Text style={s.tileEmoji}>{info.emoji}</Text>
        </View>
        <Text style={s.tileTitle}>{info.title}</Text>
        <Text style={s.tileBlurb}>{info.blurb}</Text>
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', gap: 4, paddingTop: 4 },
  bubble: {
    backgroundColor: '#fff',
    borderRadius: radius,
    paddingVertical: 10,
    paddingHorizontal: 18,
    maxWidth: 440,
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#E3F2E7',
    marginBottom: 6,
  },
  bubbleTail: {
    position: 'absolute',
    bottom: -12,
    width: 20,
    height: 20,
    backgroundColor: '#fff',
    borderRightWidth: 3,
    borderBottomWidth: 3,
    borderColor: '#E3F2E7',
    transform: [{ rotate: '45deg' }],
  },
  hello: { fontSize: font.big, fontFamily: fonts.heavy, color: colors.ink },
  greet: { fontSize: font.body, fontFamily: fonts.body, color: colors.inkSoft, textAlign: 'center' },
  tapHint: { fontSize: font.small, fontFamily: fonts.bold, color: colors.primaryDark, opacity: 0.8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center', marginTop: 4 },
  tileWrap: { width: '46%', minWidth: 150, maxWidth: 260, flexGrow: 1 },
  tile: {
    borderRadius: radius + 6,
    padding: 14,
    minHeight: 150,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 2,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    shadowColor: '#3A5A40',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  emojiBadge: { width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  tileEmoji: { fontSize: 40 },
  tileTitle: { fontSize: font.body, fontFamily: fonts.heavy, color: colors.ink, textAlign: 'center' },
  tileBlurb: { fontSize: font.small, fontFamily: fonts.body, color: colors.inkSoft, textAlign: 'center' },
  stickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#FFF3C4',
    borderRadius: 999,
    paddingVertical: 12,
    borderWidth: 3,
    borderColor: colors.accent,
    marginTop: 6,
  },
  stickerEmoji: { fontSize: 28 },
  stickerText: { fontSize: font.body, fontFamily: fonts.heavy, color: colors.ink },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, flexWrap: 'wrap', gap: 8 },
  time: { fontSize: font.small, color: colors.ink, fontFamily: fonts.bold, backgroundColor: 'rgba(255,255,255,0.7)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  parent: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.7)' },
  parentText: { fontSize: font.small, color: colors.inkSoft, fontFamily: fonts.bold },
});
