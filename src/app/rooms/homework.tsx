/**
 * Homework Helper: Socratic coaching that never hands over the answer.
 * Snap a worksheet photo to be walked through it step by step. Parents see
 * struggle areas (subject + how many hints), never the conversation, which
 * lives only in this screen's memory.
 */
import * as ImagePicker from 'expo-image-picker';
import React, { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { parseProblem } from '../../ai/mock';
import { TalkBar, TurnView, useGuide } from '../../components/talk';
import { useAward } from '../../components/useAward';
import { Btn, Card, GuideSays, P, Screen, styles } from '../../components/ui';
import { AGE_BANDS } from '../../safety/ageBands';
import type { TurnResult } from '../../safety/pipeline';
import { useStore } from '../../state/store';
import { roomInfo } from '../../theme';

type Line = { who: 'child' | 'guide'; text: string };

function subjectOf(text: string): string {
  const t = text.toLowerCase();
  if (parseProblem(t) || /\d|math|fraction|times|plus|minus|divide|add|subtract/.test(t)) return 'math';
  if (/spell|letter|word|read|sentence|grammar|vowel|rhyme/.test(t)) return 'reading & spelling';
  if (/science|plant|animal|planet|water|energy|experiment/.test(t)) return 'science';
  if (/history|map|country|state|capital/.test(t)) return 'social studies';
  return 'other';
}

export default function HomeworkRoom() {
  const info = roomInfo.homework;
  const { updateProgress } = useStore();
  const { award, cheer } = useAward();
  const { result, loading, send, band } = useGuide('homework');
  const [lines, setLines] = useState<Line[]>([]);
  const [last, setLast] = useState<TurnResult | null>(null);
  const problem = useRef<string | undefined>(undefined);
  const subject = useRef('other');
  const hints = useRef(0);

  function addHints(n: number) {
    hints.current += n;
    const subj = subject.current;
    updateProgress(
      (p) => {
        const cur = p.homework[subj] ?? { sessions: 0, hints: 0, solvedAlone: 0 };
        return { ...p, homework: { ...p.homework, [subj]: { ...cur, hints: cur.hints + n } } };
      },
      { room: 'homework', metric: 'hint', skill: subj },
    );
  }

  function startProblem(text: string) {
    problem.current = text;
    subject.current = subjectOf(text);
    hints.current = 0;
    const subj = subject.current;
    updateProgress(
      (p) => {
        const cur = p.homework[subj] ?? { sessions: 0, hints: 0, solvedAlone: 0 };
        return { ...p, homework: { ...p.homework, [subj]: { ...cur, sessions: cur.sessions + 1 } } };
      },
      { room: 'homework', metric: 'session', skill: subj },
    );
  }

  async function say(text: string, wantsHint = false) {
    const isNew = !problem.current || !!parseProblem(text) || (text.length > 12 && !/^\s*-?\d+/.test(text));
    if (isNew && !wantsHint) startProblem(text);
    if (!wantsHint) setLines((l) => [...l, { who: 'child', text }]);
    const r = await send(wantsHint ? '' : text, 'coach', {
      context: { problem: problem.current ?? '', hintLevel: hints.current, wantsHint },
    });
    setLast(r);
    if (r.kind !== 'disclosure') setLines((l) => [...l, { who: 'guide', text: r.text }]);
  }

  async function snap() {
    const opts: ImagePicker.ImagePickerOptions = { base64: true, quality: 0.5, mediaTypes: ['images'] };
    let picked: ImagePicker.ImagePickerResult;
    if (Platform.OS === 'web') {
      picked = await ImagePicker.launchImageLibraryAsync(opts);
    } else {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      picked = perm.granted ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    }
    if (picked.canceled || !picked.assets?.[0]?.base64) return;
    setLines((l) => [...l, { who: 'child', text: '📸 (worksheet photo)' }]);
    // The photo is sent only for this request and never stored.
    const r = await send('', 'worksheet', { imageBase64: picked.assets[0].base64 });
    setLast(r);
    setLines((l) => [...l, { who: 'guide', text: r.text }]);
    problem.current = undefined;
  }

  function solved() {
    if (!award('homework-hero')) cheer();
    const subj = subject.current;
    if (hints.current === 0) {
      updateProgress(
        (p) => {
          const cur = p.homework[subj] ?? { sessions: 0, hints: 0, solvedAlone: 0 };
          return { ...p, homework: { ...p.homework, [subj]: { ...cur, solvedAlone: cur.solvedAlone + 1 } } };
        },
        { room: 'homework', metric: 'solved_alone', skill: subj },
      );
    }
    setLines((l) => [...l, { who: 'guide', text: 'You did it! I love how you kept thinking. What’s the next problem?' }]);
    problem.current = undefined;
    hints.current = 0;
  }

  return (
    <Screen title={info.title} emoji={info.emoji} bg="#FFF8F0">
      <GuideSays
        text={
          band === '4-7'
            ? 'Tell me your homework question. I will help you think. You do the figuring out!'
            : "Tell me the problem or snap your worksheet. I won't give you answers, but I'll help you find them yourself!"
        }
        mood="curious"
      />
      {lines.map((l, i) => (
        <View key={i} style={{ alignSelf: l.who === 'child' ? 'flex-end' : 'flex-start', maxWidth: '88%' }}>
          <Card style={{ backgroundColor: l.who === 'child' ? '#FFE8CC' : '#fff', padding: 12 }}>
            <P>{l.text}</P>
          </Card>
        </View>
      ))}
      {loading && <GuideSays text="" loading />}
      {last?.kind === 'disclosure' && <TurnView result={result} />}

      <View style={styles.row}>
        <Btn label="💡 I need a hint" kind="soft" disabled={!problem.current || loading} onPress={() => { addHints(1); say('', true); }} style={{ flexGrow: 1 }} />
        <Btn label="🎉 I got it!" kind="soft" disabled={!problem.current || loading} onPress={solved} style={{ flexGrow: 1 }} />
        {AGE_BANDS[band].features.homeworkPhoto && (
          <Btn label="📸 Snap worksheet" kind="ghost" disabled={loading} onPress={snap} style={{ flexGrow: 1 }} />
        )}
      </View>
      <TalkBar onSend={(t) => say(t)} disabled={loading} placeholder="Type the problem, like 7 + 5" />
    </Screen>
  );
}
