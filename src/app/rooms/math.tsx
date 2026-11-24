/**
 * Math Gym: adaptive practice across many topics, with visual manipulatives and
 * hints that name the exact mistake. Streaks and points reward effort (days
 * practised, trying again, using hints), never speed: there is no timer here.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { guide, pick } from '../../character/persona';
import { Manipulative } from '../../components/Manipulatives';
import { useAward } from '../../components/useAward';
import { MATH_LABEL } from '../../content/skillLabels';
import { Btn, Card, GuideSays, H, P, Screen, styles } from '../../components/ui';
import { creditEffort, effortPoints, effortStreak, freshSkill, servedLevel, type PracticeKind } from '../../lib/adaptive';
import { adapt, explainMistake, hintFor, makeProblem, skillMaxLevel, type MathProblem } from '../../lib/mathGen';
import { speak } from '../../lib/voice';
import { AGE_BANDS, type MathSkill } from '../../safety/ageBands';
import { useStore } from '../../state/store';
import { todayKey } from '../../state/types';
import { colors, font, fonts, radius, roomInfo } from '../../theme';


const GROUPS: { title: string; skills: MathSkill[] }[] = [
  { title: 'Numbers', skills: ['counting', 'addition', 'subtraction', 'comparing', 'missing', 'patterns'] },
  { title: 'Times and sharing', skills: ['timestables', 'multiplication', 'division'] },
  { title: 'Parts of a whole', skills: ['fractions'] },
  { title: 'Real life', skills: ['time', 'money', 'wordproblems'] },
];

const stars = (level: number, max: number) => '★'.repeat(level) + '☆'.repeat(Math.max(0, max - level));

/** Pictures that ARE the question are always shown; the rest are help. */
const VISUAL_IS_QUESTION = new Set(['clock', 'coins', 'pizza', 'fractionbars']);

export default function MathRoom() {
  const info = roomInfo.math;
  const { state, updateProgress } = useStore();
  const { award, cheer } = useAward();
  const band = state.profile?.band ?? '4-7';
  const available = AGE_BANDS[band].features.mathSkills;
  const { width } = useWindowDimensions();
  const vw = Math.min(width - 64, 560);
  const [skill, setSkill] = useState<MathSkill | null>(null);
  const [problem, setProblem] = useState<MathProblem | null>(null);
  const [kind, setKind] = useState<PracticeKind>('normal');
  const [picked, setPicked] = useState<string | null>(null);
  const [tried, setTried] = useState<string[]>([]);
  const [showHelp, setShowHelp] = useState(false);
  const [hintIndex, setHintIndex] = useState(-1);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [triesToday, setTriesToday] = useState(0);
  const [message, setMessage] = useState('');

  const streak = useMemo(() => effortStreak(state.progress.practiceDays, todayKey()), [state.progress.practiceDays]);
  const nChoices = band === '4-7' ? 3 : 4;
  const points = state.progress.effortPoints ?? 0;

  function next(s: MathSkill) {
    const max = skillMaxLevel(s, band);
    const served = servedLevel(state.progress.math[s] ?? freshSkill(), max);
    const p = makeProblem(s, served.level, nChoices, Math.random, band === '4-7' ? 100 : Infinity, band);
    setProblem(p);
    setKind(served.kind);
    setPicked(null);
    setTried([]);
    setHintIndex(-1);
    setHintsUsed(0);
    setShowHelp(band === '4-7' || VISUAL_IS_QUESTION.has(p.visual.kind) || s === 'counting');
    setMessage('');
  }

  function choose(s: MathSkill) {
    setSkill(s);
    next(s);
  }

  function useHint() {
    if (!problem) return;
    const n = Math.min(hintIndex + 1, problem.hints.length - 1);
    setHintIndex(n);
    if (hintIndex < problem.hints.length - 1) setHintsUsed((h) => h + 1);
    if (n >= 1) setShowHelp(true);
    if (state.settings.voiceOn) speak(hintFor(problem, n), { band });
  }

  function answer(c: string) {
    if (!problem || !skill || tried.includes(c)) return;
    const right = c === problem.answer;
    const mistake = right ? null : explainMistake(problem, c);
    const firstTry = tried.length === 0;
    const max = skillMaxLevel(skill, band);
    setPicked(c);
    if (!right) setTried((t) => [...t, c]);
    setTriesToday((n) => n + 1);

    const before = state.progress.math[skill] ?? freshSkill();
    const tries = (state.progress.mathTries ?? 0) + 1;
    updateProgress(
      (p) => {
        let cur = p.math[skill] ?? freshSkill();
        // Only the first try moves the level; trying again is pure effort.
        if (firstTry) cur = adapt(cur, { correct: right, reason: mistake?.reason, practice: kind }, max);
        if (right) cur = creditEffort(cur, { retried: !firstTry, hints: hintsUsed });
        const earned = right ? effortPoints({ solved: true, retried: !firstTry, hints: hintsUsed }) : 0;
        return { ...p, mathTries: (p.mathTries ?? 0) + 1, effortPoints: (p.effortPoints ?? 0) + earned, math: { ...p.math, [skill]: cur } };
      },
      { room: 'math', metric: right ? (firstTry ? 'correct' : 'retry_solved') : 'try', skill },
    );

    let gotSticker = award('math-first');
    if (!gotSticker && tries >= 10) gotSticker = award('math-10');
    if (right && !firstTry) gotSticker = award('kept-trying') || gotSticker;
    if (right && firstTry && kind === 'normal' && adapt(before, true, max).level > before.level && before.level === 1) gotSticker = award('level-up') || gotSticker;
    if (right && !gotSticker) cheer();

    const msg = right
      ? !firstTry
        ? 'You kept trying and you got it! That is how brains grow!'
        : pick(['Yes! Great thinking!', 'You got it!', 'Wonderful work!'])
      : (mistake as { text: string }).text;
    setMessage(msg);
    if (!right) setShowHelp(true);
    if (state.settings.voiceOn) speak(msg, { band });
  }

  const solved = problem && picked === problem.answer;
  const level = problem?.level ?? 1;
  const max = skill ? skillMaxLevel(skill, band) : 5;

  return (
    <Screen title={info.title} emoji={info.emoji} bg="#F2FFF6">
      <View style={s.stats}>
        <Text style={s.stat}>🌱 {streak} day effort streak</Text>
        <Text style={s.stat}>⭐ {points} effort points</Text>
        <Text style={s.stat}>💪 {triesToday} tries today</Text>
      </View>

      {!skill ? (
        <>
          <GuideSays text="Let's warm up our brains! Pick a game. There is no rush and no timer here. Points come from trying, trying again and using hints." mood="happy" />
          {GROUPS.map((g) => {
            const skills = g.skills.filter((sk) => available.includes(sk));
            if (!skills.length) return null;
            return (
              <View key={g.title} style={{ gap: 8 }}>
                <H>{g.title}</H>
                {skills.map((sk) => (
                  <Btn
                    key={sk}
                    label={`${MATH_LABEL[sk]}   ${stars(state.progress.math[sk]?.level ?? 1, skillMaxLevel(sk, band))}`}
                    kind="soft"
                    onPress={() => choose(sk)}
                  />
                ))}
              </View>
            );
          })}
        </>
      ) : problem ? (
        <>
          <Text style={s.skillTitle}>{MATH_LABEL[skill]}</Text>
          {kind !== 'normal' && (
            <Text style={s.note}>{kind === 'scaffold' ? '🌱 A gentle warm-up, just for practice' : '🔁 A quick review of something you learned before'}</Text>
          )}
          <Card style={{ alignItems: 'center' }}>
            <P soft>
              Level {level} {stars(level, max)}
            </P>
            <Text style={s.prompt}>{problem.prompt}</Text>
            {problem.visual.kind === 'none' ? null : showHelp ? (
              <Manipulative visual={problem.visual} width={vw} />
            ) : (
              <Btn label="👀 Show me with pictures" kind="ghost" onPress={() => setShowHelp(true)} />
            )}
          </Card>

          <View style={s.choices}>
            {problem.choices.map((c) => {
              const wasTried = tried.includes(c);
              const right = picked === c && c === problem.answer;
              return (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  accessibilityLabel={`Answer ${c}${wasTried ? ', already tried' : ''}`}
                  disabled={!!solved || wasTried}
                  onPress={() => answer(c)}
                  style={[s.choice, right && { backgroundColor: '#C6F6D5', borderColor: colors.primary }, wasTried && { backgroundColor: '#FFF1E6', opacity: 0.6 }]}
                >
                  <Text style={s.choiceText}>{c}</Text>
                </Pressable>
              );
            })}
          </View>

          {hintIndex >= 0 && !solved ? <GuideSays text={hintFor(problem, hintIndex)} mood="curious" /> : null}
          {message ? <GuideSays text={message} mood={solved ? 'proud' : 'caring'} /> : null}

          {!solved && (
            <Btn
              label={hintIndex < 0 ? '💡 I want a hint' : hintIndex < problem.hints.length - 1 ? '💡 Another hint' : '💡 Say the last hint again'}
              kind="soft"
              onPress={useHint}
            />
          )}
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
  skillTitle: { fontSize: font.title, fontFamily: fonts.heavy, color: colors.ink, textAlign: 'center' },
  note: { fontSize: font.small, fontFamily: fonts.bold, color: colors.calm, textAlign: 'center' },
  prompt: { fontSize: 30, fontFamily: fonts.heavy, color: colors.ink, textAlign: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  choice: { minWidth: 96, paddingVertical: 18, paddingHorizontal: 20, borderRadius: radius, backgroundColor: '#fff', borderWidth: 3, borderColor: colors.line, alignItems: 'center' },
  choiceText: { fontSize: 26, fontFamily: fonts.heavy, color: colors.ink },
});
