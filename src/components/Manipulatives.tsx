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
    case 'pizza':
      return <Pizza slices={visual.slices} colored={visual.colored} size={Math.min(width, 220)} />;
    case 'array':
      return <ArrayGrid rows={visual.rows} cols={visual.cols} width={width} />;
    case 'clock':
      return <Clock hour={visual.hour} minute={visual.minute} size={Math.min(width, 240)} />;
    case 'coins':
      return <Coins values={visual.values} width={width} />;
    case 'fractionbars':
      return <FractionBars bars={visual.bars} width={width} />;
    case 'none':
      return null;
  }
}

/** Rows and columns of dots: a times fact as an array. */
function ArrayGrid({ rows, cols, width }: { rows: number; cols: number; width: number }) {
  const gap = 4;
  const dot = Math.max(8, Math.min(22, Math.floor((width - gap * (cols + 1)) / cols / 2)));
  const w = cols * (dot * 2 + gap) + gap;
  const h = rows * (dot * 2 + gap) + gap;
  return (
    <View accessibilityLabel={`${rows} rows of ${cols} dots`} style={{ alignItems: 'center' }}>
      <Svg width={w} height={h}>
        {Array.from({ length: rows * cols }, (_, i) => (
          <Circle
            key={i}
            cx={gap + dot + (i % cols) * (dot * 2 + gap)}
            cy={gap + dot + Math.floor(i / cols) * (dot * 2 + gap)}
            r={dot}
            fill={Math.floor(i / cols) % 2 === 0 ? '#4C9BE8' : '#F59E42'}
          />
        ))}
      </Svg>
    </View>
  );
}

/** An analog clock with accurate hands (the hour hand creeps between numbers). */
function Clock({ hour, minute, size }: { hour: number; minute: number; size: number }) {
  const c = size / 2;
  const r = c - 8;
  const pt = (deg: number, len: number) => ({ x: c + len * Math.sin((deg * Math.PI) / 180), y: c - len * Math.cos((deg * Math.PI) / 180) });
  const hourDeg = (hour % 12) * 30 + minute * 0.5;
  const minDeg = minute * 6;
  const hp = pt(hourDeg, r * 0.5);
  const mp = pt(minDeg, r * 0.78);
  return (
    <View accessibilityLabel="An analog clock" style={{ alignItems: 'center' }}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={r} fill="#FFFDF5" stroke="#2F5D46" strokeWidth={4} />
        {Array.from({ length: 60 }, (_, i) => {
          const major = i % 5 === 0;
          const a = pt(i * 6, r - 2);
          const b = pt(i * 6, r - (major ? 12 : 6));
          return <Line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#2F5D46" strokeWidth={major ? 2.5 : 1} />;
        })}
        {Array.from({ length: 12 }, (_, i) => {
          const p = pt((i + 1) * 30, r - 26);
          return (
            <SvgText key={i} x={p.x} y={p.y + 6} fontSize={size * 0.085} fontWeight="bold" textAnchor="middle" fill="#2B3A33">
              {i + 1}
            </SvgText>
          );
        })}
        <Line x1={c} y1={c} x2={hp.x} y2={hp.y} stroke="#E94B3C" strokeWidth={7} strokeLinecap="round" />
        <Line x1={c} y1={c} x2={mp.x} y2={mp.y} stroke="#4C9BE8" strokeWidth={4} strokeLinecap="round" />
        <Circle cx={c} cy={c} r={5} fill="#2B3A33" />
      </Svg>
    </View>
  );
}

const COIN_STYLE: Record<number, { fill: string; stroke: string; label: string; r: number }> = {
  1: { fill: '#C98A5A', stroke: '#8B5E3C', label: '1¢', r: 15 },
  5: { fill: '#C9CED6', stroke: '#8A929E', label: '5¢', r: 18 },
  10: { fill: '#DDE1E7', stroke: '#9AA2AE', label: '10¢', r: 14 },
  25: { fill: '#D4D8DE', stroke: '#8A929E', label: '25¢', r: 21 },
  100: { fill: '#9ED6A4', stroke: '#4C9B5A', label: '$1', r: 24 },
};

/** Coins and dollar bills laid out in rows, each labelled with its value. */
function Coins({ values, width }: { values: number[]; width: number }) {
  const maxR = 24;
  const slot = maxR * 2 + 8;
  const perRow = Math.max(1, Math.floor(width / slot));
  const rows = Math.ceil(values.length / perRow);
  return (
    <View accessibilityLabel={`Coins: ${values.join(', ')} cents`} style={{ alignItems: 'center' }}>
      <Svg width={Math.min(width, perRow * slot)} height={rows * slot}>
        {values.map((v, i) => {
          const st = COIN_STYLE[v] ?? COIN_STYLE[1];
          const x = (i % perRow) * slot + slot / 2;
          const y = Math.floor(i / perRow) * slot + slot / 2;
          return (
            <G key={i}>
              <Circle cx={x} cy={y} r={st.r} fill={st.fill} stroke={st.stroke} strokeWidth={3} />
              <SvgText x={x} y={y + 5} fontSize={st.r * 0.7} fontWeight="bold" textAnchor="middle" fill="#2B3A33">
                {st.label}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

/** Bars cut into equal parts with some parts shaded, stacked so they can be compared by eye. */
function FractionBars({ bars, width }: { bars: { parts: number; shaded: number }[]; width: number }) {
  const w = Math.min(width, 420);
  const h = 34;
  const gap = 12;
  return (
    <View accessibilityLabel={bars.map((b) => `${b.shaded} of ${b.parts} parts shaded`).join(', ')} style={{ alignItems: 'center' }}>
      <Svg width={w} height={bars.length * (h + gap)}>
        {bars.map((b, bi) => (
          <G key={bi}>
            {Array.from({ length: b.parts }, (_, i) => (
              <Rect
                key={i}
                x={(i * w) / b.parts + 1}
                y={bi * (h + gap)}
                width={w / b.parts - 2}
                height={h}
                rx={5}
                fill={i < b.shaded ? '#F26B5B' : '#FBE3A1'}
                stroke="#C98A3E"
                strokeWidth={2}
              />
            ))}
          </G>
        ))}
      </Svg>
    </View>
  );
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
