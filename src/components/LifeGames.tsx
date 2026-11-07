/**
 * Two game types used across the Life Skills levels:
 * - SortGame: tap the bucket an item belongs in (Safe or Not Safe, Needs or Wants...).
 * - OrderGame: tap the steps of a routine in the right order.
 * Wrong answers get a kind explanation; nothing is timed and nothing is lost.
 */
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { guide, pick } from '../character/persona';
import type { Routine, SortGame as SortGameT } from '../content/library';
import { pickRound, shuffleSteps } from '../lib/lifePath';
import { colors, font, fonts, radius } from '../theme';
import { Btn, Card, GuideSays, H, P } from './ui';

export const PASS_FRACTION = 4 / 6;

export function SortGame({ game, onFinish }: { game: SortGameT; onFinish: (correct: number, total: number) => void }) {
  const [round, setRound] = useState(0);
  const items = useMemo(() => pickRound(game), [game, round]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<'a' | 'b' | null>(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const item = items[i];

  function choose(b: 'a' | 'b') {
    if (picked) return;
    setPicked(b);
    if (b === item.bucket) setCorrect((c) => c + 1);
  }

  function next() {
    if (i + 1 < items.length) {
      setI(i + 1);
      setPicked(null);
      return;
    }
    setDone(true);
    onFinish(correct, items.length);
  }

  function again() {
    setRound((r) => r + 1);
    setI(0);
    setPicked(null);
    setCorrect(0);
    setDone(false);
  }

  if (done) {
    const pass = correct / items.length >= PASS_FRACTION;
    return (
      <Card style={{ alignItems: 'center' }}>
        <Text style={{ fontSize: 48 }}>{pass ? '🌟' : '🌱'}</Text>
        <H>
          {correct} of {items.length}
        </H>
        <P>{pass ? 'Great sorting! You really thought about each one.' : `${pick(guide.catchphrases.praiseEffort)} Let's try a new round!`}</P>
        <Btn label="Play again" kind="soft" onPress={again} />
      </Card>
    );
  }

  const right = picked && picked === item.bucket;
  const rightBucket = game.buckets.find((b) => b.id === item.bucket)!;
  return (
    <View style={{ gap: 12 }}>
      <P soft>
        {i + 1} of {items.length} · {game.question}
      </P>
      <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
        <Text style={{ fontSize: 64 }}>{item.emoji}</Text>
        <Text style={s.item}>{item.text}</Text>
      </Card>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {game.buckets.map((b) => {
          const isRight = picked && b.id === item.bucket;
          const isWrong = picked === b.id && b.id !== item.bucket;
          return (
            <View key={b.id} style={{ flex: 1 }}>
              <Btn
                label={`${b.emoji} ${b.label}`}
                big
                kind={isRight ? 'primary' : isWrong ? 'danger' : 'soft'}
                disabled={!!picked && !isRight && !isWrong}
                onPress={() => choose(b.id)}
              />
            </View>
          );
        })}
      </View>
      {picked ? (
        <>
          <GuideSays text={right ? pick(['Yes! That’s right!', 'You got it!', 'Great thinking!']) : `Good try! That one is “${rightBucket.label}”. Now you know!`} mood={right ? 'proud' : 'caring'} />
          <Btn label={i + 1 < items.length ? 'Next ›' : 'See how I did'} onPress={next} />
        </>
      ) : null}
    </View>
  );
}

export function OrderGame({ routine, onFinish }: { routine: Routine; onFinish: () => void }) {
  const order = useMemo(() => shuffleSteps(routine.steps), [routine]);
  const [placed, setPlaced] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number | null>(null);
  const done = placed.length === routine.steps.length;

  function tapStep(idx: number) {
    if (placed.includes(idx)) return;
    if (idx === placed.length) {
      const next = [...placed, idx];
      setPlaced(next);
      setWrong(null);
      if (next.length === routine.steps.length) onFinish();
    } else setWrong(idx);
  }

  return (
    <View style={{ gap: 12 }}>
      <P>Tap the steps in the right order. What comes {placed.length === 0 ? 'first' : 'next'}?</P>
      <Card>
        {placed.map((idx, n) => (
          <Text key={idx} style={s.placed}>
            {n + 1}. {routine.steps[idx]} ✅
          </Text>
        ))}
        {!placed.length && <P soft>Your steps will show up here.</P>}
      </Card>
      {!done &&
        order
          .filter((idx) => !placed.includes(idx))
          .map((idx) => (
            <Btn key={idx} label={routine.steps[idx]} kind={wrong === idx ? 'danger' : 'ghost'} onPress={() => tapStep(idx)} />
          ))}
      {wrong !== null && !done ? <GuideSays text="Hmm, not that one yet. Think about what happens first. Try another!" mood="caring" /> : null}
      {done ? <GuideSays text={`You put every step in order! ${routine.tip}`} mood="proud" /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  item: { fontFamily: fonts.heavy, fontSize: font.title, color: colors.ink, textAlign: 'center' },
  placed: { fontFamily: fonts.bold, fontSize: font.body, color: colors.primaryDark, paddingVertical: 2, borderRadius: radius },
});
