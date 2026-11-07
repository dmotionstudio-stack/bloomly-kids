/**
 * Read-along text: words light up as the guide reads. Uses the speech
 * engine's word-boundary events where the platform provides them, and a
 * gentle timer otherwise. Tap any word to hear it on its own.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { speak, stopSpeaking, wordsPerMinute } from '../lib/voice';
import type { AgeBand } from '../safety/types';
import { colors, fonts } from '../theme';
import { Btn } from './ui';

export function ReadAlong({
  text,
  band,
  bedtime,
  dark,
  voiceOn,
  onFinished,
}: {
  text: string;
  band: AgeBand;
  bedtime?: boolean;
  dark?: boolean;
  voiceOn: boolean;
  onFinished?: () => void;
}) {
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const starts = useMemo(() => {
    const out: number[] = [];
    let pos = 0;
    for (const w of words) {
      const at = text.indexOf(w, pos);
      out.push(at);
      pos = at + w.length;
    }
    return out;
  }, [text, words]);
  const [idx, setIdx] = useState(-1);
  const [reading, setReading] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const sawBoundary = useRef(false);

  useEffect(() => () => {
    stopSpeaking();
    if (timer.current) clearInterval(timer.current);
  }, []);

  useEffect(() => {
    stop();
    setIdx(-1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stopSpeaking();
    setReading(false);
  }

  function finish() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setReading(false);
    setIdx(words.length);
    onFinished?.();
  }

  function start() {
    stop();
    setReading(true);
    setIdx(0);
    sawBoundary.current = false;
    const msPerWord = 60000 / wordsPerMinute(band, bedtime);
    let i = 0;
    timer.current = setInterval(() => {
      if (sawBoundary.current) return; // the speech engine is driving highlights
      i += 1;
      if (i >= words.length) {
        if (!voiceOn) finish();
        return;
      }
      setIdx(i);
    }, msPerWord);
    if (voiceOn) {
      speak(text, {
        band,
        bedtime,
        onBoundary: (ci) => {
          sawBoundary.current = true;
          let w = 0;
          while (w + 1 < starts.length && starts[w + 1] <= ci) w++;
          setIdx(w);
        },
        onDone: finish,
      });
    }
  }

  const ink = dark ? colors.nightInk : colors.ink;
  return (
    <View style={{ gap: 14 }}>
      <Text style={{ fontSize: band === '4-7' ? 28 : 24, lineHeight: band === '4-7' ? 44 : 38 }} accessibilityLabel={text}>
        {words.map((w, i) => (
          <Text
            key={i}
            onPress={() => voiceOn && speak(w, { band, bedtime })}
            style={{
              color: ink,
              backgroundColor: i === idx ? (dark ? '#3D4A82' : '#FFE58A') : 'transparent',
              fontFamily: i === idx ? fonts.heavy : fonts.body,
              borderRadius: 6,
            }}
          >
            {w}
            {i < words.length - 1 ? ' ' : ''}
          </Text>
        ))}
      </Text>
      <Btn label={reading ? '⏸ Stop' : voiceOn ? '🔊 Read to me' : '👆 Read along'} kind={dark ? 'calm' : 'soft'} onPress={reading ? stop : start} />
    </View>
  );
}
