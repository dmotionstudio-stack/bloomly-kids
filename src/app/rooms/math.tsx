/**
 * Math Gym: adaptive practice with blocks, number lines and pizza fractions.
 * Streaks count effort (days practiced, tries, trying again), never speed:
 * there is no timer anywhere in this room.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { guide, pick } from '../../character/persona';
import { Manipulative } from '../../components/Manipulatives';
import { useAward } from '../../components/useAward';
import { Btn, Card, Chip, GuideSays, P, Screen, styles } from '../../components/ui';
import { adapt, effortStreak, freshSkill, makeProblem, type MathProblem } from '../../lib/mathGen';
import { speak } from '../../lib/voice';
import { AGE_BANDS, type MathSkill } from '../../safety/ageBands';
import { useStore } from '../../state/store';
import { todayKey } from '../../state/types';
import { colors, font, radius, roomInfo, fonts } from '../../theme';

const SKILL_LABEL: Record<MathSkill, string> = {
  counting: '🧱 Counting',
  addition: '➕ Adding',
  subtraction: '➖ Taking away',
  multiplication: '✖️ Times',
  division: '➗ Sharing',
  fractions: '🍕 Pizza fractions',
  comparing: '⚖️ Bigger or smaller',
  missing: '🕵️ Missing number',
  patterns: '🔮 What comes next',
};

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);

export default function MathRoom() {
  const info = roomInfo.math;
  const { state, updateProgress } = useStore();
  const { award, cheer } = useAward();
  const band = state.profile?.band ?? '4-7';
  const skills = AGE_BANDS[band].features.mathSkills;
  const { width } = useWindowDimensions();
  const vw = Math.min(width - 64, 560);
  const [skill, setSkill] = useState<MathSkill | null>(null);
  const [problem, setProblem] = useState<MathProblem | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [triesThisProblem, setTries] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [triesToday, setTriesToday] = useState(0);
  const [message, setMessage] = useState('');

  const streak = useMemo(() => effortStreak(state.progress.practiceDays, todayKey()), [state.progress.practiceDays]);
  const nChoices = band === '4-7' ? 3 : 4;

  function next(s: MathSkill) {
    const level = state.progress.math[s]?.level ?? 1;
    setPicked(null);
    setTries(0);
    // Pizza and counting problems are pictures; the others offer pictures as help.
    const p = makeProblem(s, level, nChoices, Math.random, band === '4-7' ? 100 : Infinity);
    setProblem(p);
    setShowHelp(band === '4-7' || p.visual.kind === 'pizza' || p.skill === 'counting');
    setMessage('');
  }

  function choose(s: MathSkill) {
    setSkill(s);
    next(s);
  }

  function answer(c: string) {
    if (!problem || !skill) return;
    const right = c === problem.answer;
    setPicked(c);
    setTriesToday((n) => n + 1);
    // Only the first try counts toward adaptive difficulty; retries are pure effort.
    const before = state.progress.math[skill] ?? freshSkill();
    const tries = (state.progress.mathTries ?? 0) + 1;
    updateProgress((p) => ({ ...p, mathTries: (p.mathTries ?? 0) + 1 }));
    let gotSticker = award('math-first');
    if (!gotSticker && tries >= 10) gotSticker = award('math-10');
    if (right && triesThisProblem > 0) gotSticker = award('kept-trying') || gotSticker;
    if (right && triesThisProblem === 0 && adapt(before, true).level > before.level && before.level === 1) gotSticker = award('level-up') || gotSticker;
    if (right && !gotSticker) cheer();
    if (triesThisProblem === 0) {
      updateProgress(
        (p) => ({ ...p, math: { ...p.math, [skill]: adapt(p.math[skill] ?? freshSkill(), right) } }),
        { room: 'math', metric: right ? 'correct' : 'try', skill },
      );
    } else {
      updateProgress((p) => p, { room: 'math', metric: 'retry', skill });
    }
    setTries((n) => n + 1);
    const msg = right
      ? triesThisProblem > 0
        ? 'You kept trying and you got it! That is how brains grow!'
        : pick(['Yes! Great thinking!', 'You got it!', 'Wonderful work!'])
      : pick(['Good try! Look at the picture and count again.', 'Almost! Try another one. Mistakes help us learn.']);
    setMessage(msg);
    if (!right) setShowHelp(true);
    if (state.settings.voiceOn) speak(msg, { band });
  }

  const level = skill ? state.progress.math[skill]?.level ?? 1 : 1;
  const solved = problem && picked === problem.answer;

  return (
    <Screen title={info.title} emoji={info.emoji} bg="#F2FFF6">
      <View style={s.stats}>
        <Text style={s.stat}>🌱 {streak} day effort streak</Text>
        <Text style={s.stat}>💪 {triesToday} tries today</Text>
      </View>

      {!skill ? (
        <>
          <GuideSays text="Let's warm up our brains! Pick a game. There is no rush here, take all the time you need." mood="happy" />
          <View style={{ gap: 10 }}>
            {skills.map((sk) => (
              <Btn key={sk} label={`${SKILL_LABEL[sk]}  ${stars(state.progress.math[sk]?.level ?? 1)}`} kind="soft" big onPress={() => choose(sk)} />
            ))}
          </View>
        </>
      ) : problem ? (
        <>
          <View style={styles.row}>
            {skills.map((sk) => (
              <Chip key={sk} label={SKILL_LABEL[sk]} selected={sk === skill} onPress={() => choose(sk)} />
            ))}
          </View>
          <Card style={{ alignItems: 'center' }}>
            <P soft>Level {level} {stars(level)}</P>
            <Text style={s.prompt}>{problem.prompt}</Text>
            {problem.visual.kind === 'none' ? null : showHelp ? (
              <Manipulative visual={problem.visual} width={vw} />
            ) : (
              <Btn label="👀 Show me with pictures" kind="ghost" onPress={() => setShowHelp(true)} />
            )}
          </Card>
          <View style={s.choices}>
            {problem.choices.map((c) => {
              const isPicked = picked === c;
              const right = isPicked && c === problem.answer;
              return (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  accessibilityLabel={`Answer ${c}`}
                  disabled={!!solved}
                  onPress={() => answer(c)}
                  style={[s.choice, right && { backgroundColor: '#C6F6D5', borderColor: colors.primary }, isPicked && !right && { backgroundColor: '#FFF1E6' }]}
                >
                  <Text style={s.choiceText}>{c}</Text>
                </Pressable>
              );
            })}
          </View>
          {message ? <GuideSays text={message} mood={solved ? 'proud' : 'caring'} /> : null}
          {solved && <Btn label="Next one ➜" big onPress={() => next(skill)} />}
          <Btn label="Pick a different game" kind="ghost" onPress={() => setSkill(null)} />
        </>
      ) : null}
      <P soft>{guide.name} cheers for trying, not for being fast.</P>
    </Screen>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  stat: { fontSize: font.small, fontFamily: fonts.heavy, color: colors.primaryDark, backgroundColor: '#E1F5E8', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  prompt: { fontSize: 34, fontFamily: fonts.heavy, color: colors.ink, textAlign: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  choice: { minWidth: 96, paddingVertical: 18, paddingHorizontal: 20, borderRadius: radius, backgroundColor: '#fff', borderWidth: 3, borderColor: colors.line, alignItems: 'center' },
  choiceText: { fontSize: 28, fontFamily: fonts.heavy, color: colors.ink },
});
