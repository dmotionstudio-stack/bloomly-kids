/** Soft decorative background: sky, clouds, hills, flowers and sparkles. Purely visual. */
import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop, G } from 'react-native-svg';

export function Meadow() {
  const { width, height } = useWindowDimensions();
  const w = width;
  const h = height;
  const hill = h * 0.78;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#D8F0FF" />
            <Stop offset="0.55" stopColor="#FFF6E0" />
            <Stop offset="1" stopColor="#FFF0D6" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={h} fill="url(#sky)" />
        <Circle cx={w - 60} cy={70} r={38} fill="#FFE27A" opacity={0.9} />
        <Cloud x={w * 0.12} y={60} s={1} />
        <Cloud x={w * 0.62} y={130} s={0.8} />
        <Cloud x={w * 0.35} y={h * 0.42} s={0.6} />
        <Path d={`M0 ${hill} Q ${w * 0.25} ${hill - 60} ${w * 0.5} ${hill} T ${w} ${hill - 20} V ${h} H 0 Z`} fill="#BFE8C5" />
        <Path d={`M0 ${hill + 50} Q ${w * 0.35} ${hill + 5} ${w * 0.7} ${hill + 45} T ${w} ${hill + 35} V ${h} H 0 Z`} fill="#A6DDB0" />
        {Array.from({ length: Math.ceil(w / 90) }, (_, i) => (
          <Flower key={i} x={30 + i * 90 + (i % 2) * 25} y={hill + 70 + (i % 3) * 22} color={['#FF9EBB', '#FFD166', '#B79CFF', '#FFFFFF'][i % 4]} />
        ))}
        {[[0.08, 0.3], [0.9, 0.35], [0.5, 0.2], [0.2, 0.62], [0.82, 0.6]].map(([x, y], i) => (
          <Path key={i} d={sparkle(w * x, h * y, 7)} fill="#FFFFFF" opacity={0.9} />
        ))}
      </Svg>
    </View>
  );
}

function Cloud({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <G opacity={0.9}>
      <Ellipse cx={x} cy={y} rx={46 * s} ry={22 * s} fill="#fff" />
      <Ellipse cx={x + 30 * s} cy={y - 12 * s} rx={30 * s} ry={22 * s} fill="#fff" />
      <Ellipse cx={x - 28 * s} cy={y - 6 * s} rx={24 * s} ry={18 * s} fill="#fff" />
    </G>
  );
}

function Flower({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <G>
      <Path d={`M${x} ${y} L${x} ${y + 24}`} stroke="#5BAF6A" strokeWidth={3} />
      {[0, 72, 144, 216, 288].map((a) => (
        <Circle key={a} cx={x + 7 * Math.cos((a * Math.PI) / 180)} cy={y + 7 * Math.sin((a * Math.PI) / 180)} r={5} fill={color} />
      ))}
      <Circle cx={x} cy={y} r={4} fill="#F59E42" />
    </G>
  );
}

function sparkle(x: number, y: number, r: number) {
  return `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`;
}
