/**
 * The guide's drawn look. PLACEHOLDER for the real Bloomly Hollow character:
 * replace this component (and `persona.ts`) to swap the guide everywhere.
 */
import React from 'react';
import Svg, { Circle, Ellipse, Path, G } from 'react-native-svg';
import { guide, type Mood } from './persona';

export function BloomFace({ size = 120, mood = 'happy', blink = false }: { size?: number; mood?: Mood; blink?: boolean }) {
  const c = guide.colors;
  const eyes =
    mood === 'sleepy' || blink ? (
      <G stroke={c.outline} strokeWidth={4} strokeLinecap="round" fill="none">
        <Path d="M36 58 q8 6 16 0" />
        <Path d="M68 58 q8 6 16 0" />
      </G>
    ) : (
      <G fill={c.outline}>
        <Ellipse cx={44} cy={57} rx={mood === 'curious' ? 6 : 5} ry={mood === 'curious' ? 8 : 7} />
        <Ellipse cx={76} cy={57} rx={5} ry={7} />
        <Circle cx={46} cy={54} r={2} fill="#fff" />
        <Circle cx={78} cy={54} r={2} fill="#fff" />
      </G>
    );
  const mouth = {
    happy: 'M48 76 q12 12 24 0',
    proud: 'M46 74 q14 16 28 0',
    curious: 'M54 78 q6 -4 12 0',
    calm: 'M50 78 q10 6 20 0',
    caring: 'M50 77 q10 8 20 0',
    sleepy: 'M54 80 q6 3 12 0',
  }[mood];
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessibilityLabel={`${guide.name}, your guide`}>
      {/* leaf sprout */}
      <Path d="M60 22 C 56 8, 40 6, 34 12 C 44 14, 52 18, 60 26 Z" fill={c.leaf} />
      <Path d="M60 22 C 64 8, 82 4, 88 10 C 78 13, 68 18, 60 26 Z" fill={c.leaf} />
      <Path d="M60 26 L60 18" stroke={c.outline} strokeWidth={3} strokeLinecap="round" />
      {/* body */}
      <Ellipse cx={60} cy={66} rx={44} ry={40} fill={c.body} stroke={c.outline} strokeWidth={3} />
      {/* cheeks */}
      <Ellipse cx={34} cy={72} rx={7} ry={4.5} fill={c.cheek} opacity={0.8} />
      <Ellipse cx={86} cy={72} rx={7} ry={4.5} fill={c.cheek} opacity={0.8} />
      {eyes}
      <Path d={mouth} stroke={c.outline} strokeWidth={4} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
