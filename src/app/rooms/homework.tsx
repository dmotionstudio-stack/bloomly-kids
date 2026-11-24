/**
 * Homework Helper: Socratic coaching that never hands over the answer.
 *
 * The child works through five steps (Understand, Plan, Try, Check, Explain).
 * Math, grammar, science, geography and spelling problems are coached by the
 * curated on-device engine (src/lib/homeworkCoach.ts), which checks the
 * child's own answer, names the exact slip and gives three hints that never
 * state the answer. Other problems go to the guide AI, with the same guarded
 * pipeline. Every reply goes through the input filter and the output check.
 *
 * Parents see struggle AREAS (curated concepts, hint and slip counts), never
 * the conversation, which lives only in this screen's memory.
 */
import * as ImagePicker from 'expo-image-picker';
import React, { useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { TalkBar, TurnView, useGuide } from '../../components/talk';
import { useAward } from '../../components/useAward';
import { Btn, Card, GuideSays, P, Screen, styles } from '../../components/ui';
import { effortPoints } from '../../lib/adaptive';
import { detect, giveHint, respond, startSession, stepLabel, type CoachReply, type CoachSession } from '../../lib/homeworkCoach';
import { AGE_BANDS } from '../../safety/ageBands';
import type { Generate, TurnResult } from '../../safety/pipeline';
import { useStore } from '../../state/store';
import { colors, fonts, roomInfo } from '../../theme';

type Line = { who: 'child' | 'guide'; text: string; tag?: 'good' | 'slip' };

type ConceptStats = { sessions: number; hints: number; slips: number; solvedAlone: number };
const blank: ConceptStats = { sessions: 0, hints: 0, slips: 0, solvedAlone: 0 };

export default function HomeworkRoom() {
  const info = roomInfo.homework;
  const { updateProgress } = useStore();
  const { award, cheer } = useAward();
  const { result, loading, send, band } = useGuide('homework');
  const [lines, setLines] = useState<Line[]>([]);
  const [last, setLast] = useState<TurnResult | null>(null);
  const [session, setSession] = useState<CoachSession | null>(null);
  const [needsAdult, setNeedsAdult] = useState(false);
  // Free-form (AI) problems have no engine session.
  const free = useRef<{ problem: string; hints: number; subject: string } | null>(null);
  const credited = useRef(false);

  const hasProblem = Boolean(session) || Boolean(free.current);

  /** Counts only: a curated concept key, never anything the child typed. */
  function bump(concept: string, subject: string, d: Partial<ConceptStats>, metric: string, reason?: string) {
    updateProgress(
      (p) => {
        const cur = p.homeworkConcepts?.[concept] ?? blank;
        const sub = p.homework[subject] ?? { sessions: 0, hints: 0, solvedAlone: 0 };
        const next: ConceptStats = {
          sessions: cur.sessions + (d.sessions ?? 0),
          hints: cur.hints + (d.hints ?? 0),
          slips: cur.slips + (d.slips ?? 0),
          solvedAlone: cur.solvedAlone + (d.solvedAlone ?? 0),
        };
        return {
          ...p,
          homework: { ...p.homework, [subject]: { sessions: sub.sessions + (d.sessions ?? 0), hints: sub.hints + (d.hints ?? 0), solvedAlone: sub.solvedAlone + (d.solvedAlone ?? 0) } },
          homeworkConcepts: { ...p.homeworkConcepts, [concept]: next },
          homeworkSlips: reason ? { ...p.homeworkSlips, [reason]: (p.homeworkSlips?.[reason] ?? 0) + 1 } : p.homeworkSlips,
        };
      },
      { room: 'homework', metric, skill: concept },
    );
  }

  /** Run an engine reply through the guarded pipeline (input filter, output check) without leaving the device. */
  async function engine(text: string, run: () => CoachReply): Promise<CoachReply | null> {
    let out: CoachReply | null = null;
    const onDevice: Generate = async () => {
      out = run();
      return out.text;
    };
    const r = await send(text, 'coach', { context: { concept: session?.concept ?? '' } }, { local: onDevice });
    setLast(r);
    if (r.kind === 'disclosure') return null;
    if (r.kind !== 'answer' || !out) {
      setLines((l) => [...l, { who: 'guide', text: r.text }]);
      return null;
    }
    return out;
  }

  function show(r: CoachReply) {
    setSession(r.session);
    setNeedsAdult(Boolean(r.needsAdult));
    setLines((l) => [...l, { who: 'guide', text: r.text, tag: r.correct === true ? 'good' : r.correct === false ? 'slip' : undefined }]);
  }

  function finish(s: CoachSession) {
    if (credited.current || !s.solved) return;
    credited.current = true;
    const alone = s.hintLevel === 0 && s.attempts === 0;
    bump(s.concept, s.subject, alone ? { solvedAlone: 1 } : {}, 'solved');
    updateProgress((p) => ({ ...p, effortPoints: (p.effortPoints ?? 0) + effortPoints({ solved: true, retried: s.attempts > 0, hints: s.hintLevel }) }));
    if (!award('homework-hero')) cheer();
  }

  async function say(text: string) {
    setLines((l) => [...l, { who: 'child', text }]);

    const d = detect(text);
    const wordCount = text.trim().split(/\s+/).length;
    const isNew =
      !hasProblem ||
      Boolean(session?.done) ||
      (d.task.kind !== 'open' && d.concept !== session?.concept && (wordCount >= 4 || d.task.kind === 'math')) ||
      (Boolean(free.current) && d.task.kind !== 'open' && wordCount >= 4);

    if (isNew) {
      credited.current = false;
      setNeedsAdult(false);
      if (d.task.kind === 'open') {
        free.current = { problem: text, hints: 0, subject: d.subject };
        setSession(null);
        bump(d.concept, d.subject, { sessions: 1 }, 'session');
        const r = await send(text, 'coach', { context: { problem: text, hintLevel: 0, wantsHint: false } });
        setLast(r);
        if (r.kind !== 'disclosure') setLines((l) => [...l, { who: 'guide', text: r.text }]);
        return;
      }
      free.current = null;
      const r = await engine(text, () => startSession(text, band));
      if (r) {
        bump(r.session.concept, r.session.subject, { sessions: 1 }, 'session');
        show(r);
      }
      return;
    }

    if (free.current) {
      const r = await send(text, 'coach', { context: { problem: free.current.problem, hintLevel: free.current.hints, wantsHint: false } });
      setLast(r);
      if (r.kind !== 'disclosure') setLines((l) => [...l, { who: 'guide', text: r.text }]);
      return;
    }
    const s = session!;
    const r = await engine(text, () => respond(s, text));
    if (!r) return;
    if (r.correct === false) bump(s.concept, s.subject, { slips: 1 }, 'slip', r.reason);
    show(r);
    if (r.session.solved) finish(r.session);
  }

  async function wantHint() {
    if (free.current) {
      free.current.hints += 1;
      bump('general:problem-solving', free.current.subject, { hints: 1 }, 'hint');
      const r = await send('', 'coach', { context: { problem: free.current.problem, hintLevel: free.current.hints, wantsHint: true } });
      setLast(r);
      if (r.kind !== 'disclosure') setLines((l) => [...l, { who: 'guide', text: r.text }]);
      return;
    }
    const s = session;
    if (!s || s.done) return;
    const r = await engine('', () => giveHint(s));
    if (!r) return;
    bump(s.concept, s.subject, { hints: 1 }, 'hint');
    show(r);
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
    setSession(null);
    free.current = null;
  }

  /** "I got it!" for free-form problems, or when the child wants to finish early. */
  function solved() {
    if (session) {
      const done = { ...session, solved: true, done: true };
      setSession(done);
      finish(done);
    } else if (free.current) {
      bump('general:problem-solving', free.current.subject, free.current.hints === 0 ? { solvedAlone: 1 } : {}, 'solved_alone');
      if (!award('homework-hero')) cheer();
      free.current = null;
    }
    setLines((l) => [...l, { who: 'guide', text: 'You did it! I love how you kept thinking. What’s the next problem?' }]);
  }

  const canHint = !loading && hasProblem && !session?.done;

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
          <Card style={{ backgroundColor: l.who === 'child' ? '#FFE8CC' : l.tag === 'good' ? '#E8F7EC' : '#fff', padding: 12 }}>
            <P>{l.text}</P>
          </Card>
        </View>
      ))}
      {session && !session.done ? (
        <Text style={{ fontFamily: fonts.heavy, color: colors.inkSoft, textAlign: 'center' }}>{stepLabel(session.step)}</Text>
      ) : null}
      {needsAdult ? (
        <Card style={{ backgroundColor: '#FFF3C4' }}>
          <P>🤝 This one is tricky, and that is okay! Show it to a grown-up or your teacher and tell them what you tried.</P>
        </Card>
      ) : null}
      {loading && <GuideSays text="" loading />}
      {last?.kind === 'disclosure' && <TurnView result={result} />}

      <View style={styles.row}>
        <Btn label="💡 I need a hint" kind="soft" disabled={!canHint} onPress={wantHint} style={{ flexGrow: 1 }} />
        <Btn label="🎉 I got it!" kind="soft" disabled={!canHint} onPress={solved} style={{ flexGrow: 1 }} />
        {AGE_BANDS[band].features.homeworkPhoto && (
          <Btn label="📸 Snap worksheet" kind="ghost" disabled={loading} onPress={snap} style={{ flexGrow: 1 }} />
        )}
      </View>
      <TalkBar onSend={(t) => say(t)} disabled={loading} placeholder="Type the problem, like 7 + 5, or ask about plants, capitals, plurals…" />
    </Screen>
  );
}
