/**
 * Bloom, alive: gently bobs, blinks now and then, and giggles with a happy
 * wiggle when tapped. Stays still when the device asks for reduced motion.
 * Part of the character module: swap it with BloomFace.tsx and persona.ts.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable } from 'react-native';
import { tap, useReducedMotion } from '../lib/fun';
import { speak } from '../lib/voice';
import type { AgeBand } from '../safety/types';
import { BloomFace } from './BloomFace';
import { guide, pick, type Mood } from './persona';

export function AnimatedBloom({
  size = 120,
  mood = 'happy',
  band,
  voiceOn = true,
  onTap,
}: {
  size?: number;
  mood?: Mood;
  band: AgeBand;
  voiceOn?: boolean;
  /** Called with the giggle line so the screen can show it. */
  onTap?: (line: string) => void;
}) {
  const reduced = useReducedMotion();
  const bob = useRef(new Animated.Value(0)).current;
  const wiggle = useRef(new Animated.Value(0)).current;
  const [blink, setBlink] = useState(false);
  const [happy, setHappy] = useState(false);

  useEffect(() => {
    if (reduced || mood === 'sleepy') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, mood, bob]);

  useEffect(() => {
    if (mood === 'sleepy') return;
    let t: ReturnType<typeof setTimeout>;
    const schedule = () => {
      t = setTimeout(() => {
        setBlink(true);
        setTimeout(() => setBlink(false), 140);
        schedule();
      }, 2500 + Math.random() * 3000);
    };
    schedule();
    return () => clearTimeout(t);
  }, [mood]);

  function onPress() {
    tap();
    const line = pick(guide.catchphrases.giggles);
    if (voiceOn) speak(line, { band });
    onTap?.(line);
    setHappy(true);
    setTimeout(() => setHappy(false), 1200);
    if (reduced) return;
    wiggle.setValue(0);
    Animated.sequence([
      Animated.timing(wiggle, { toValue: 1, duration: 90, useNativeDriver: true }),
      Animated.timing(wiggle, { toValue: -1, duration: 120, useNativeDriver: true }),
      Animated.timing(wiggle, { toValue: 1, duration: 120, useNativeDriver: true }),
      Animated.spring(wiggle, { toValue: 0, friction: 4, useNativeDriver: true }),
    ]).start();
  }

  const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.06] });
  const rotate = wiggle.interpolate({ inputRange: [-1, 1], outputRange: ['-12deg', '12deg'] });
  const scale = wiggle.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.08, 1, 1.08] });

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Tap ${guide.name} to say hi`} hitSlop={10}>
      <Animated.View style={{ transform: [{ translateY }, { rotate }, { scale }] }}>
        <BloomFace size={size} mood={happy ? 'proud' : mood} blink={blink && !happy} />
      </Animated.View>
    </Pressable>
  );
}
