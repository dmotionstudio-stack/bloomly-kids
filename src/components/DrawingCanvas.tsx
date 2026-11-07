import React, { useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import type { Stroke } from '../state/types';
import { colors, radius } from '../theme';

/** Drawings are stored at this size so gallery thumbnails match on any screen. */
export const CANVAS = 320;

export const PALETTE: { name: string; hex: string }[] = [
  { name: 'black', hex: '#2B2B2B' },
  { name: 'red', hex: '#E94B3C' },
  { name: 'orange', hex: '#F59E42' },
  { name: 'yellow', hex: '#F7D23E' },
  { name: 'green', hex: '#4CB872' },
  { name: 'blue', hex: '#4C9BE8' },
  { name: 'purple', hex: '#9B6BDB' },
  { name: 'pink', hex: '#F47FB0' },
  { name: 'brown', hex: '#8B5E3C' },
];

export function DrawingCanvas({
  strokes,
  onChange,
  size,
}: {
  strokes: Stroke[];
  onChange: (s: Stroke[]) => void;
  size: number;
}) {
  const [color, setColor] = useState(PALETTE[5].hex);
  const [current, setCurrent] = useState<string>('');
  const pathRef = useRef('');
  const colorRef = useRef(color);
  colorRef.current = color;
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        const { locationX, locationY } = e.nativeEvent;
        pathRef.current = `M${locationX.toFixed(1)} ${locationY.toFixed(1)}`;
        setCurrent(pathRef.current);
      },
      onPanResponderMove: (e) => {
        const { locationX, locationY } = e.nativeEvent;
        pathRef.current += ` L${locationX.toFixed(1)} ${locationY.toFixed(1)}`;
        setCurrent(pathRef.current);
      },
      onPanResponderRelease: () => {
        if (pathRef.current) onChange([...strokesRef.current, { color: colorRef.current, width: 6, d: pathRef.current }]);
        pathRef.current = '';
        setCurrent('');
      },
    }),
  ).current;

  return (
    <View style={{ gap: 10, alignItems: 'center' }}>
      <View style={[s.canvas, { width: size, height: size }]} {...responder.panHandlers} accessibilityLabel="Drawing area">
        <Svg width={size} height={size} pointerEvents="none">
          <Rect x={0} y={0} width={size} height={size} fill="#fff" />
          {strokes.map((st, i) => (
            <Path key={i} d={st.d} stroke={st.color} strokeWidth={st.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {current ? <Path d={current} stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
        </Svg>
      </View>
      <View style={s.palette}>
        {PALETTE.map((p) => (
          <Pressable
            key={p.hex}
            accessibilityRole="button"
            accessibilityLabel={`${p.name} crayon`}
            accessibilityState={{ selected: color === p.hex }}
            onPress={() => setColor(p.hex)}
            style={[s.swatch, { backgroundColor: p.hex }, color === p.hex && s.selected]}
          />
        ))}
      </View>
    </View>
  );
}

/** Small read-only render for the gallery. */
export function DrawingThumb({ strokes, size, canvas }: { strokes: Stroke[]; size: number; canvas: number }) {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${canvas} ${canvas}`}>
      <Rect x={0} y={0} width={canvas} height={canvas} fill="#fff" />
      {strokes.map((st, i) => (
        <Path key={i} d={st.d} stroke={st.color} strokeWidth={st.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

export function colorNames(strokes: Stroke[]): string[] {
  const used = new Set(strokes.map((s) => s.color));
  return PALETTE.filter((p) => used.has(p.hex)).map((p) => p.name);
}

const s = StyleSheet.create({
  canvas: { borderRadius: radius, overflow: 'hidden', borderWidth: 3, borderColor: colors.line, backgroundColor: '#fff' },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  swatch: { width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: '#fff' },
  selected: { borderColor: colors.ink, transform: [{ scale: 1.15 }] },
});
