/**
 * Celebrations: a shower of petals and stars plus an optional toast (used for
 * new stickers). Short, never blocks touches, and skipped (toast only) when the
 * device asks for reduced motion. Celebrations mark effort and finishing
 * things; they never nudge the child to keep playing.
 */
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { tap, useReducedMotion } from '../lib/fun';
import { colors, fonts, radius } from '../theme';

const PIECES = ['🌸', '⭐', '🍃', '✨', '🌼', '💛', '🎉', '🦋'];
const COUNT = 26;

interface Toast {
  emoji: string;
  title: string;
  subtitle?: string;
  /** No confetti or buzz: for calm moments such as bedtime. */
  quiet?: boolean;
}

const Ctx = createContext<(toast?: Toast) => void>(() => {});

export function useCelebrate() {
  return useContext(Ctx);
}

export function CelebrateProvider({ children }: { children: React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [burst, setBurst] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const fall = useRef(new Animated.Value(0)).current;
  const toastAnim = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pieces = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => ({
        key: `${burst}-${i}`,
        emoji: PIECES[Math.floor(Math.random() * PIECES.length)],
        x: Math.random() * width,
        drift: (Math.random() - 0.5) * 120,
        delay: Math.random() * 0.25,
        spin: (Math.random() - 0.5) * 720,
        size: 18 + Math.random() * 16,
      })),
    // a fresh set of pieces for each burst
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [burst, width],
  );

  const celebrate = useCallback(
    (t?: Toast) => {
      if (!t?.quiet) tap('success');
      if (!reduced && !t?.quiet) {
        setBurst((b) => b + 1);
        fall.setValue(0);
        Animated.timing(fall, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() =>
          setBurst(0),
        );
      }
      if (t) {
        setToast(t);
        if (toastTimer.current) clearTimeout(toastTimer.current);
        toastAnim.setValue(0);
        Animated.spring(toastAnim, { toValue: 1, friction: 6, useNativeDriver: true }).start();
        toastTimer.current = setTimeout(() => {
          Animated.timing(toastAnim, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => setToast(null));
        }, 2600);
      }
    },
    [reduced, fall, toastAnim],
  );

  return (
    <Ctx.Provider value={celebrate}>
      {children}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {burst > 0 &&
          pieces.map((p) => {
            const progress = fall.interpolate({ inputRange: [0, p.delay, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' });
            return (
              <Animated.Text
                key={p.key}
                style={{
                  position: 'absolute',
                  left: p.x,
                  top: -40,
                  fontSize: p.size,
                  opacity: fall.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
                  transform: [
                    { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.85] }) },
                    { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
                    { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
                  ],
                }}
              >
                {p.emoji}
              </Animated.Text>
            );
          })}
        {toast && (
          <Animated.View
            accessibilityLiveRegion="polite"
            style={[
              s.toast,
              {
                opacity: toastAnim,
                transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) }, { scale: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }],
              },
            ]}
          >
            <Text style={s.toastEmoji}>{toast.emoji}</Text>
            <View style={{ flexShrink: 1 }}>
              <Text style={s.toastTitle}>{toast.title}</Text>
              {toast.subtitle ? <Text style={s.toastSub}>{toast.subtitle}</Text> : null}
            </View>
          </Animated.View>
        )}
      </View>
    </Ctx.Provider>
  );
}

const s = StyleSheet.create({
  toast: {
    position: 'absolute',
    top: 48,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFBEA',
    borderRadius: radius,
    borderWidth: 3,
    borderColor: colors.accent,
    paddingVertical: 10,
    paddingHorizontal: 18,
    maxWidth: 420,
    marginHorizontal: 16,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  toastEmoji: { fontSize: 40 },
  toastTitle: { fontFamily: fonts.heavy, fontSize: 20, color: colors.ink },
  toastSub: { fontFamily: fonts.body, fontSize: 15, color: colors.inkSoft },
});
