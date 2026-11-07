/** Visual math manipulatives: base-ten blocks, groups, a number line and pizza fractions. */
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { Visual } from '../lib/mathGen';

const BLOCK_COLORS = ['#4C9BE8', '#F59E42'];

export function Manipulative({ visual, width = 320 }: { visual: Visual; width?: number }) {
  switch (visual.kind) {
    case 'blocks':
      return <Blocks numbers={visual.numbers} width={width} />;
    case 'groups':
      return <Groups groups={visual.groups} each={visual.each} width={width} />;
    case 'numberline':
      return <NumberLine start={visual.start} hop={visual.hop} max={visual.max} width={width} />;
    case 'none':
      return null;
    case 'pizza':
      return <Pizza slices={visual.slices} colored={visual.colored} size={Math.min(width, 220)} />;
  }
}

/** Tens as rods, ones as cubes, one colour per addend. */
function Blocks({ numbers, width }: { numbers: number[]; width: number }) {
  const cube = 18;
  const gap = 4;
  const items: { x: number; y: number; w: number; h: number; color: string }[] = [];
  let x = 0;
  let y = 0;
  const rowH = cube * 10 + gap;
  numbers.forEach((n, idx) => {
    const color = BLOCK_COLORS[idx % 2];
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    for (let t = 0; t < tens; t++) {
      if (x + cube > width) {
        x = 0;
        y += rowH;
      }
      items.push({ x, y, w: cube, h: cube * 10, color });
      x += cube + gap;
    }
    for (let o = 0; o < ones; o++) {
      if (x + cube > width) {
        x = 0;
        y += rowH;
      }
      items.push({ x, y: y + cube * 9, w: cube, h: cube, color });
      x += cube + gap;
    }
    x += cube; // space between addends
  });
  const height = y + rowH;
  return (
    <View accessibilityLabel={`Blocks showing ${numbers.join(' and ')}`}>
      <Svg width={width} height={height}>
        {items.map((it, i) =>
          it.h > cube ? (
            <G key={i}>
              <Rect x={it.x} y={it.y} width={it.w} height={it.h} fill={it.color} rx={3} />
              {Array.from({ length: 9 }, (_, k) => (
                <Line key={k} x1={it.x} x2={it.x + it.w} y1={it.y + cube * (k + 1)} y2={it.y + cube * (k + 1)} stroke="#fff" strokeWidth={1} />
              ))}
            </G>
          ) : (
            <Rect key={i} x={it.x} y={it.y} width={it.w} height={it.h} fill={it.color} rx={3} />
          ),
        )}
      </Svg>
    </View>
  );
}

/** Equal groups for multiplication and division. */
function Groups({ groups, each, width }: { groups: number; each: number; width: number }) {
  const dot = 10;
  const perRow = Math.max(1, Math.min(each, 6));
  const boxW = perRow * (dot * 2 + 2) + 10;
  const boxH = Math.ceil(each / perRow) * (dot * 2 + 2) + 10;
  const cols = Math.max(1, Math.floor(width / (boxW + 8)));
  const rows = Math.ceil(groups / cols);
  return (
    <View accessibilityLabel={`${groups} groups of ${each}`}>
      <Svg width={width} height={rows * (boxH + 8)}>
        {Array.from({ length: groups }, (_, g) => {
          const gx = (g % cols) * (boxW + 8);
          const gy = Math.floor(g / cols) * (boxH + 8);
          return (
            <G key={g}>
              <Rect x={gx} y={gy} width={boxW} height={boxH} rx={10} fill="#F1F7FF" stroke="#BCD4F0" />
              {Array.from({ length: each }, (_, k) => (
                <Circle
                  key={k}
                  cx={gx + 5 + dot + (k % perRow) * (dot * 2 + 2)}
                  cy={gy + 5 + dot + Math.floor(k / perRow) * (dot * 2 + 2)}
                  r={dot}
                  fill="#F59E42"
                />
              ))}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

/** Start point and hop arcs; the child counts where the hops land. */
function NumberLine({ start, hop, max, width }: { start: number; hop: number; max: number; width: number }) {
  const lo = 0;
  const hi = Math.max(max, start + Math.max(hop, 0), 1);
  const pad = 16;
  const scale = (v: number) => pad + ((v - lo) / (hi - lo)) * (width - pad * 2);
  const labelEvery = hi <= 20 ? 1 : hi <= 50 ? 5 : 10;
  const steps = Math.abs(hop);
  const dir = Math.sign(hop);
  const arcEvery = steps <= 20 ? 1 : Math.ceil(steps / 10);
  const arcs: number[] = [];
  for (let i = 0; i < steps; i += arcEvery) arcs.push(start + dir * i);
  const y = 70;
  return (
    <View accessibilityLabel={`Number line starting at ${start}, ${steps} hops ${dir >= 0 ? 'forward' : 'back'}`}>
      <Svg width={width} height={100}>
        <Line x1={pad} x2={width - pad} y1={y} y2={y} stroke="#5E6E66" strokeWidth={2} />
        {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((v) => (
          <G key={v}>
            <Line x1={scale(v)} x2={scale(v)} y1={y - (v % labelEvery === 0 ? 7 : 4)} y2={y + (v % labelEvery === 0 ? 7 : 4)} stroke="#5E6E66" />
            {v % labelEvery === 0 && (
              <SvgText x={scale(v)} y={y + 22} fontSize={11} textAnchor="middle" fill="#2B3A33">
                {v}
              </SvgText>
            )}
          </G>
        ))}
        {arcs.map((from, i) => {
          const to = from + dir * Math.min(arcEvery, steps - i * arcEvery);
          const x1 = scale(from);
          const x2 = scale(to);
          return <Path key={i} d={`M${x1} ${y} Q${(x1 + x2) / 2} ${y - 34} ${x2} ${y}`} stroke="#4CB872" strokeWidth={2} fill="none" />;
        })}
        <Circle cx={scale(start)} cy={y} r={7} fill="#4C9BE8" />
      </Svg>
    </View>
  );
}

/** A pizza cut into equal slices with some slices topped. */
function Pizza({ slices, colored, size }: { slices: number; colored: number; size: number }) {
  const r = size / 2 - 6;
  const c = size / 2;
  const paths = Array.from({ length: slices }, (_, i) => {
    const a0 = (i / slices) * Math.PI * 2 - Math.PI / 2;
    const a1 = ((i + 1) / slices) * Math.PI * 2 - Math.PI / 2;
    const x0 = c + r * Math.cos(a0);
    const y0 = c + r * Math.sin(a0);
    const x1 = c + r * Math.cos(a1);
    const y1 = c + r * Math.sin(a1);
    const large = a1 - a0 > Math.PI ? 1 : 0;
    return { d: `M${c} ${c} L${x0} ${y0} A${r} ${r} 0 ${large} 1 ${x1} ${y1} Z`, mid: (a0 + a1) / 2, topped: i < colored };
  });
  return (
    <View accessibilityLabel={`A pizza cut into ${slices} slices with ${colored} topped`} style={{ alignItems: 'center' }}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={r + 4} fill="#E2A65A" />
        {paths.map((p, i) => (
          <G key={i}>
            <Path d={p.d} fill={p.topped ? '#F26B5B' : '#FBE3A1'} stroke="#C98A3E" strokeWidth={2} />
            {p.topped && (
              <>
                <Circle cx={c + r * 0.55 * Math.cos(p.mid)} cy={c + r * 0.55 * Math.sin(p.mid)} r={6} fill="#A33A2E" />
                <Circle cx={c + r * 0.8 * Math.cos(p.mid + 0.15)} cy={c + r * 0.8 * Math.sin(p.mid + 0.15)} r={4} fill="#3E8E41" />
              </>
            )}
          </G>
        ))}
      </Svg>
    </View>
  );
}
