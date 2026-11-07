import { router } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BloomFace } from '../character/BloomFace';
import type { Mood } from '../character/persona';
import { colors, font, radius, fonts } from '../theme';

export function Screen({
  title,
  emoji,
  children,
  bg = colors.bg,
  scroll = true,
  dark = false,
  onBack,
}: {
  title?: string;
  emoji?: string;
  children: React.ReactNode;
  bg?: string;
  scroll?: boolean;
  dark?: boolean;
  onBack?: () => void;
}) {
  const body = scroll ? (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.scroll, { flex: 1 }]}>{children}</View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      {title ? (
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
            style={styles.back}
            hitSlop={12}
          >
            <Text style={[styles.backText, dark && { color: colors.nightInk }]}>‹ Back</Text>
          </Pressable>
          <Text style={[styles.title, dark && { color: colors.nightInk }]} numberOfLines={1}>
            {emoji ? `${emoji} ` : ''}
            {title}
          </Text>
          <View style={{ width: 70 }} />
        </View>
      ) : null}
      <View style={styles.center}>{body}</View>
    </SafeAreaView>
  );
}

export function Btn({
  label,
  onPress,
  kind = 'primary',
  disabled,
  style,
  big,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'soft' | 'ghost' | 'danger' | 'calm';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  big?: boolean;
  accessibilityLabel?: string;
}) {
  const bg = {
    primary: colors.primary,
    soft: '#EAF6EE',
    ghost: 'transparent',
    danger: colors.danger,
    calm: colors.calm,
  }[kind];
  const fg = kind === 'soft' || kind === 'ghost' ? colors.primaryDark : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        big && styles.btnBig,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        kind === 'ghost' && { borderWidth: 2, borderColor: colors.line },
        style,
      ]}
    >
      <Text style={[styles.btnText, big && { fontSize: font.title }, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function GuideSays({
  text,
  mood = 'happy',
  loading,
  dark,
}: {
  text: string;
  mood?: Mood;
  loading?: boolean;
  dark?: boolean;
}) {
  return (
    <View style={styles.says}>
      <BloomFace size={72} mood={loading ? 'curious' : mood} />
      <View style={[styles.bubble, dark && { backgroundColor: '#2A3560' }]}>
        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Text style={[styles.bubbleText, dark && { color: colors.nightInk }]}>{text}</Text>
        )}
      </View>
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    >
      <Text style={[styles.chipText, selected && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function H({ children, dark }: { children: React.ReactNode; dark?: boolean }) {
  return <Text style={[styles.h, dark && { color: colors.nightInk }]}>{children}</Text>;
}

export function P({ children, dark, soft }: { children: React.ReactNode; dark?: boolean; soft?: boolean }) {
  return <Text style={[styles.p, soft && { color: colors.inkSoft }, dark && { color: colors.nightInk }]}>{children}</Text>;
}

export function Toggle({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} style={styles.toggle}>
      <View style={[styles.box, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
        {on ? <Text style={{ color: '#fff', fontFamily: fonts.heavy }}>✓</Text> : null}
      </View>
      <Text style={{ flex: 1, fontSize: font.small, color: colors.ink, lineHeight: 21 }}>{label}</Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 6 },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, width: '100%', maxWidth: 820, alignSelf: 'center' },
  scroll: { padding: 16, paddingBottom: 48, gap: 14 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
  },
  back: { width: 70, paddingVertical: 6 },
  backText: { fontSize: font.body, color: colors.primaryDark, fontFamily: fonts.bold },
  title: { fontSize: font.title, fontFamily: fonts.heavy, color: colors.ink, flexShrink: 1, textAlign: 'center' },
  btn: { paddingVertical: 14, paddingHorizontal: 18, borderRadius: radius, alignItems: 'center', justifyContent: 'center' },
  btnBig: { paddingVertical: 20 },
  btnText: { fontSize: font.body, fontFamily: fonts.heavy },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, gap: 10, borderWidth: 1, borderColor: colors.line },
  says: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  bubble: { flex: 1, backgroundColor: '#fff', borderRadius: radius, padding: 14, borderWidth: 1, borderColor: colors.line, minHeight: 56, justifyContent: 'center' },
  bubbleText: { fontSize: font.body, lineHeight: 28, color: colors.ink, fontFamily: fonts.body },
  chip: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, borderWidth: 2, borderColor: colors.line, backgroundColor: '#fff' },
  chipText: { fontSize: font.small, fontFamily: fonts.bold, color: colors.ink },
  h: { fontSize: font.title, fontFamily: fonts.heavy, color: colors.ink },
  p: { fontSize: font.body, lineHeight: 28, color: colors.ink, fontFamily: fonts.body },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
