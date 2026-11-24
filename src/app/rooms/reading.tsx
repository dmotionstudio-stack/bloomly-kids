/**
 * Reading & Spelling: phonics and word parts, sight words, spelling and short
 * comprehension, with read-along highlighting. Everything comes from the
 * curated library (no AI writes any of it). Like Math Gym it adapts gently,
 * names the exact slip in feedback, offers a three-step hint ladder, and
 * rewards effort rather than speed (there is no timer).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ReadAlong } from '../../components/ReadAlong';
import { Btn, Card, GuideSays, H, P, Screen, styles } from '../../components/ui';
import { useAward } from '../../components/useAward';
import { READING_LABEL, READING_SKILLS, type ReadingSkill } from '../../content/skillLabels';
import { adapt, creditEffort, effortPoints, freshSkill, servedLevel, type PracticeKind } from '../../lib/adaptive';
import {
  answerFeedback,
  comprehensionHints,
  diagnoseSpelling,
  makePhonicsQuestion,
  makeSightQuestion,
  makeSpellingItem,
  pickPassage,
  READING_MAX_LEVEL,
  splitSentences,
  type Passage,
  type ReadingQuestion,
  type SpellingItem,
} from '../../lib/reading';
import { speak } from '../../lib/voice';
import { useStore } from '../../state/store';
import { colors, font, fonts, radius, roomInfo } from '../../theme';

const stars = (level: number, max: number) => '★'.repeat(level) + '☆'.repeat(Math.max(0, max - level));

const BLURB: Record<ReadingSkill, { young: string; older: string }> = {
  phonics: { young: 'Letter sounds, rhymes, blends and long vowels', older: 'Syllables, prefixes, suffixes and roots' },
  sightwords: { young: 'Listen and find the words you see everywhere', older: 'Listen and find the tricky words that look alike' },
  spelling: { young: 'Hear a word, then build it with letter tiles', older: 'Hear a word and a sentence, then spell it' },
  comprehension: { young: 'Read a little story and answer questions', older: 'Read a passage and answer questions' },
};

/** Records one question's result in the parent-visible progress (only counts and curated keys, never the child's words). */
function useRecorder(skill: ReadingSkill) {
  const { state, updateProgress } = useStore();
  const { award, cheer } = useAward();
  const band = state.profile?.band ?? '4-7';
  const max = READING_MAX_LEVEL[skill];
  const progress = state.progress.reading?.[skill] ?? freshSkill();

  return {
    band,
    max,
    progress,
    voiceOn: state.settings.voiceOn,
    state,
    award,
    cheer,
    /** Which level (and why) to serve next. */
    next: () => servedLevel(progress, max),
    record(o: { correct: boolean; reason?: string; kind: PracticeKind; firstTry: boolean; solved: boolean; hints: number; topic?: string; word?: string }) {
      updateProgress(
        (p) => {
          let cur = p.reading?.[skill] ?? freshSkill();
          if (o.firstTry) cur = adapt(cur, { correct: o.correct, reason: o.reason, practice: o.kind }, max);
          if (o.solved) cur = creditEffort(cur, { retried: !o.firstTry, hints: o.hints });
          const trouble = { ...(p.readingTrouble ?? {}) };
          if (o.firstTry && !o.correct && o.topic) trouble[o.topic] = (trouble[o.topic] ?? 0) + 1;
          const earned = o.solved ? effortPoints({ solved: true, retried: !o.firstTry, hints: o.hints }) : 0;
          const addWord = (list: string[] | undefined) => (o.word && o.firstTry && o.correct && !(list ?? []).includes(o.word) ? [...(list ?? []), o.word].slice(-300) : list ?? []);
          return {
            ...p,
            reading: { ...(p.reading ?? {}), [skill]: cur },
            readingTrouble: trouble,
            effortPoints: (p.effortPoints ?? 0) + earned,
            spelledWords: skill === 'spelling' ? addWord(p.spelledWords) : p.spelledWords,
            sightKnown: skill === 'sightwords' ? addWord(p.sightKnown) : p.sightKnown,
          };
        },
        { room: 'reading', metric: o.solved ? (o.firstTry ? 'correct' : 'retry_solved') : 'try', skill },
      );
    },
  };
}

export default function ReadingRoom() {
  const info = roomInfo.reading;
  const { state } = useStore();
  const band = state.profile?.band ?? '4-7';
  const [mode, setMode] = useState<'menu' | ReadingSkill>('menu');

  return (
    <Screen title={info.title} emoji={info.emoji} bg="#FFF8EC" onBack={mode === 'menu' ? undefined : () => setMode('menu')}>
      {mode === 'menu' && (
        <>
          <GuideSays text="Let's play with words! There is no timer. Points come from trying, trying again and using hints." mood="happy" />
          {READING_SKILLS.map((sk) => {
            const lvl = state.progress.reading?.[sk]?.level ?? 1;
            const key = band === '4-7' ? 'young' : 'older';
            return (
              <Pressable key={sk} accessibilityRole="button" onPress={() => setMode(sk)} style={s.skillCard}>
                <Text style={s.skillTitle}>
                  {READING_LABEL[sk]}   {stars(lvl, READING_MAX_LEVEL[sk])}
                </Text>
                <Text style={s.skillBlurb}>{BLURB[sk][key]}</Text>
              </Pressable>
            );
          })}
        </>
      )}
      {mode === 'phonics' && <ChoiceGame key="phonics" skill="phonics" />}
      {mode === 'sightwords' && <ChoiceGame key="sightwords" skill="sightwords" />}
      {mode === 'spelling' && <SpellingGame key="spelling" />}
      {mode === 'comprehension' && <ComprehensionGame key="comprehension" />}
    </Screen>
  );
}

/** Hint ladder shared by the games: one more hint each tap, never the answer. */
function HintButton({ hints, index, onUse }: { hints: string[]; index: number; onUse: () => void }) {
  return (
    <Btn
      label={index < 0 ? '💡 I want a hint' : index < hints.length - 1 ? '💡 Another hint' : '💡 Hear the last hint again'}
      kind="soft"
      onPress={onUse}
    />
  );
}

// ----------------------------------------------------- phonics and sight words

function ChoiceGame({ skill }: { skill: 'phonics' | 'sightwords' }) {
  const rec = useRecorder(skill);
  const { band, voiceOn } = rec;
  const [q, setQ] = useState<ReadingQuestion | null>(null);
  const [kind, setKind] = useState<PracticeKind>('normal');
  const [tried, setTried] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [hintIndex, setHintIndex] = useState(-1);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [message, setMessage] = useState('');

  function newQuestion() {
    const served = rec.next();
    const question = skill === 'phonics' ? makePhonicsQuestion(band, served.level) : makeSightQuestion(band, served.level);
    setQ(question);
    setKind(served.kind);
    setTried([]);
    setPicked(null);
    setHintIndex(-1);
    setHintsUsed(0);
    setMessage('');
    if (voiceOn && question.spoken) speak(question.spoken, { band });
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(newQuestion, []);

  function useHint() {
    if (!q) return;
    const n = Math.min(hintIndex + 1, q.hints.length - 1);
    setHintIndex(n);
    if (hintIndex < q.hints.length - 1) setHintsUsed((h) => h + 1);
    if (voiceOn) speak(q.hints[n], { band });
  }

  function answer(c: string) {
    if (!q || tried.includes(c)) return;
    const right = c === q.answer;
    const mistake = right ? null : q.wrong[c];
    const firstTry = tried.length === 0;
    setPicked(c);
    if (!right) setTried((t) => [...t, c]);
    rec.record({ correct: right, reason: mistake?.reason, kind, firstTry, solved: right, hints: hintsUsed, topic: q.topic, word: skill === 'sightwords' ? q.answer : undefined });
    let got = false;
    if (right && firstTry) got = rec.award(skill === 'phonics' ? 'sound-sleuth' : 'sight-star');
    if (right && hintsUsed > 0 && firstTry) got = rec.award('hint-hero') || got;
    if (right && !got) rec.cheer();
    const msg = right ? (firstTry ? 'Yes! You got it!' : 'You kept trying and you got it! That is how brains grow!') : mistake?.text ?? 'Not quite yet. Try again, or tap for a hint.';
    setMessage(msg);
    if (voiceOn) speak(msg, { band });
  }

  if (!q) return null;
  const solved = picked === q.answer;
  return (
    <>
      <Text style={s.title}>{READING_LABEL[skill]}</Text>
      {kind !== 'normal' && <Text style={s.note}>{kind === 'scaffold' ? '🌱 A gentle warm-up, just for practice' : '🔁 A quick review of something you learned before'}</Text>}
      <Card style={{ alignItems: 'center', gap: 8 }}>
        <P soft>
          Level {q.level} {stars(q.level, READING_MAX_LEVEL[skill])}
        </P>
        {q.emoji ? <Text style={{ fontSize: 64 }}>{q.emoji}</Text> : null}
        <Text style={s.prompt}>{q.prompt}</Text>
        {q.spoken ? <Btn label="🔊 Hear it again" kind="ghost" onPress={() => speak(q.spoken!, { band })} /> : null}
      </Card>
      <View style={s.choices}>
        {q.choices.map((c) => {
          const wasTried = tried.includes(c);
          const right = picked === c && c === q.answer;
          return (
            <Pressable
              key={c}
              accessibilityRole="button"
              accessibilityLabel={`Answer ${c}${wasTried ? ', already tried' : ''}`}
              disabled={solved || wasTried}
              onPress={() => answer(c)}
              style={[s.choice, right && { backgroundColor: '#C6F6D5', borderColor: colors.primary }, wasTried && { backgroundColor: '#FFF1E6', opacity: 0.6 }]}
            >
              <Text style={s.choiceText}>{c}</Text>
            </Pressable>
          );
        })}
      </View>
      {hintIndex >= 0 && !solved ? <GuideSays text={q.hints[hintIndex]} mood="curious" /> : null}
      {message ? <GuideSays text={message} mood={solved ? 'proud' : 'caring'} /> : null}
      {!solved && <HintButton hints={q.hints} index={hintIndex} onUse={useHint} />}
      {solved && <Btn label="Next one ➜" big onPress={newQuestion} />}
    </>
  );
}

// ------------------------------------------------------------------- spelling

const MAX_TRIES = 3;

function SpellingGame() {
  const rec = useRecorder('spelling');
  const { band, voiceOn } = rec;
  const tiles = band === '4-7';
  const [item, setItem] = useState<SpellingItem | null>(null);
  const [kind, setKind] = useState<PracticeKind>('normal');
  const [recent, setRecent] = useState<string[]>([]);
  const [used, setUsed] = useState<number[]>([]);
  const [typed, setTyped] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [done, setDone] = useState<'solved' | 'revealed' | null>(null);
  const [hintIndex, setHintIndex] = useState(-1);
  const [hintsUsed, setHintsUsed] = useState(0);

  function say(it: SpellingItem) {
    if (voiceOn) speak(`${it.word}. ${it.sentence} ${it.word}.`, { band });
  }

  function newItem() {
    const served = rec.next();
    const it = makeSpellingItem(band, served.level, Math.random, recent);
    setItem(it);
    setKind(served.kind);
    setRecent((r) => [...r, it.word].slice(-6));
    setUsed([]);
    setTyped('');
    setAttempts(0);
    setFeedback('');
    setDone(null);
    setHintIndex(-1);
    setHintsUsed(0);
    say(it);
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(newItem, []);

  const attempt = tiles && item ? used.map((i) => item.tiles[i]).join('') : typed;

  function check() {
    if (!item || done) return;
    const res = diagnoseSpelling(attempt, item.word);
    const firstTry = attempts === 0;
    const n = attempts + 1;
    setAttempts(n);
    if (res.correct) {
      setDone('solved');
      setFeedback(firstTry ? 'Yes! You spelled it correctly!' : 'You kept trying and you got it! That is how brains grow!');
      rec.record({ correct: true, kind, firstTry, solved: true, hints: hintsUsed, topic: item.topic, word: item.word.toLowerCase() });
      let got = rec.award('speller');
      if (hintsUsed > 0 && firstTry) got = rec.award('hint-hero') || got;
      if (!got) rec.cheer();
      if (voiceOn) speak(`${item.word}. ${item.word.split('').join(' ')}. ${item.word}.`, { band });
      return;
    }
    if (firstTry) rec.record({ correct: false, reason: res.reason, kind, firstTry: true, solved: false, hints: hintsUsed, topic: item.topic });
    if (n >= MAX_TRIES) {
      setDone('revealed');
      setFeedback(`Let's learn it together. The word is spelled ${item.word.split('').join('-')}. Look at it, say it, and spell it once more to remember it!`);
      if (voiceOn) speak(`${item.word}. ${item.word.split('').join(' ')}.`, { band });
    } else {
      setFeedback(res.text);
      if (voiceOn) speak(res.text, { band });
    }
  }

  function useHint() {
    if (!item) return;
    const n = Math.min(hintIndex + 1, item.hints.length - 1);
    setHintIndex(n);
    if (hintIndex < item.hints.length - 1) setHintsUsed((h) => h + 1);
  }

  if (!item) return null;
  const available = item.tiles.map((t, i) => ({ t, i })).filter(({ i }) => !used.includes(i));
  return (
    <>
      <Text style={s.title}>{READING_LABEL.spelling}</Text>
      {kind !== 'normal' && <Text style={s.note}>{kind === 'scaffold' ? '🌱 A gentle warm-up, just for practice' : '🔁 A quick review of something you learned before'}</Text>}
      <Card style={{ alignItems: 'center', gap: 10 }}>
        <P soft>
          Level {item.level} {stars(item.level, READING_MAX_LEVEL.spelling)}
        </P>
        <Text style={s.prompt}>Listen, then spell the word.</Text>
        <View style={styles.row}>
          <Btn label="🔊 Hear the word" kind="soft" onPress={() => voiceOn && speak(item.word, { band })} />
          <Btn label="🔊 In a sentence" kind="soft" onPress={() => voiceOn && speak(item.sentence, { band })} />
        </View>
        {!voiceOn && <P soft>Sound is off. Ask a grown-up to turn it on in the Grown-ups area, or read it together: “{item.sentence}”</P>}
        {tiles ? (
          <>
            <View style={s.slots}>
              {Array.from({ length: item.word.length }, (_, i) => (
                <View key={i} style={s.slot}>
                  <Text style={s.slotText}>{used[i] !== undefined ? item.tiles[used[i]] : ''}</Text>
                </View>
              ))}
            </View>
            <View style={s.slots}>
              {available.map(({ t, i }) => (
                <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Letter ${t}`} disabled={!!done || used.length >= item.word.length} onPress={() => setUsed((u) => [...u, i])} style={s.tile}>
                  <Text style={s.tileText}>{t}</Text>
                </Pressable>
              ))}
            </View>
            <Btn label="⌫ Take back" kind="ghost" disabled={!!done || !used.length} onPress={() => setUsed((u) => u.slice(0, -1))} />
          </>
        ) : (
          <TextInput
            value={typed}
            onChangeText={(t) => setTyped(t.replace(/[^A-Za-z]/g, '').slice(0, 20))}
            editable={!done}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            placeholder="Type the word"
            accessibilityLabel="Type the word"
            style={s.input}
            onSubmitEditing={check}
          />
        )}
      </Card>
      {hintIndex >= 0 && !done ? <GuideSays text={item.hints[hintIndex]} mood="curious" /> : null}
      {feedback ? <GuideSays text={feedback} mood={done === 'solved' ? 'proud' : 'caring'} /> : null}
      {!done && <Btn label="✓ Check my spelling" big disabled={!attempt} onPress={check} />}
      {!done && <HintButton hints={item.hints} index={hintIndex} onUse={useHint} />}
      {done && <Btn label="Next word ➜" big onPress={newItem} />}
    </>
  );
}

// -------------------------------------------------------------- comprehension

function ComprehensionGame() {
  const rec = useRecorder('comprehension');
  const { band, voiceOn, state } = rec;
  const [passage, setPassage] = useState<Passage | null>(null);
  const [kind, setKind] = useState<PracticeKind>('normal');
  const [phase, setPhase] = useState<'read' | 'ask' | 'done'>('read');
  const [qi, setQi] = useState(0);
  const [tried, setTried] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);
  const [message, setMessage] = useState('');
  const [hintIndex, setHintIndex] = useState(-1);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [firstTryRight, setFirstTryRight] = useState(0);
  const { updateProgress } = useStore();

  function newPassage() {
    const served = rec.next();
    const p = pickPassage(band, served.level, Math.random, state.progress.passagesRead ?? []);
    setPassage(p);
    setKind(served.kind);
    setPhase('read');
    setQi(0);
    setTried([]);
    setSolved(false);
    setMessage('');
    setHintIndex(-1);
    setHintsUsed(0);
    setFirstTryRight(0);
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(newPassage, []);

  const hints = useMemo(() => (passage ? comprehensionHints(passage, qi) : []), [passage, qi]);

  function answer(choice: number) {
    if (!passage || solved || tried.includes(choice)) return;
    const fb = answerFeedback(passage, qi, choice);
    const firstTry = tried.length === 0;
    if (!fb.correct) setTried((t) => [...t, choice]);
    setMessage(fb.text);
    rec.record({ correct: fb.correct, reason: fb.reason, kind, firstTry, solved: fb.correct, hints: hintsUsed, topic: `passage:${passage.id}` });
    if (fb.correct) {
      setSolved(true);
      if (firstTry) setFirstTryRight((n) => n + 1);
      if (hintsUsed > 0 && firstTry) rec.award('hint-hero');
    }
    if (voiceOn) speak(fb.text, { band });
  }

  function nextQuestion() {
    if (!passage) return;
    if (qi + 1 < passage.questions.length) {
      setQi(qi + 1);
      setTried([]);
      setSolved(false);
      setMessage('');
      setHintIndex(-1);
      setHintsUsed(0);
    } else {
      setPhase('done');
      updateProgress((p) => ({ ...p, passagesRead: (p.passagesRead ?? []).includes(passage.id) ? p.passagesRead : [...(p.passagesRead ?? []), passage.id] }), {
        room: 'reading',
        metric: 'passage_read',
        skill: 'comprehension',
      });
      if (!rec.award('reader')) rec.cheer();
    }
  }

  function useHint() {
    if (!hints.length) return;
    const n = Math.min(hintIndex + 1, hints.length - 1);
    setHintIndex(n);
    if (hintIndex < hints.length - 1) setHintsUsed((h) => h + 1);
  }

  if (!passage) return null;
  const q = passage.questions[qi];
  return (
    <>
      <Text style={s.title}>{READING_LABEL.comprehension}</Text>
      {kind !== 'normal' && <Text style={s.note}>{kind === 'scaffold' ? '🌱 A gentle warm-up, just for practice' : '🔁 A quick review of something you learned before'}</Text>}
      <Card>
        <P soft>
          Level {passage.level} {stars(passage.level, READING_MAX_LEVEL.comprehension)}
        </P>
        <H>
          {passage.emoji} {passage.title}
        </H>
        <ReadAlong text={passage.text} band={band} voiceOn={voiceOn} />
      </Card>

      {phase === 'read' && <Btn label="I read it. Questions! ➜" big onPress={() => setPhase('ask')} />}

      {phase === 'ask' && (
        <>
          <Card>
            <P soft>
              Question {qi + 1} of {passage.questions.length}
            </P>
            <Text style={s.prompt}>{q.q}</Text>
          </Card>
          <View style={{ gap: 10 }}>
            {q.choices.map((c, i) => (
              <Pressable
                key={c}
                accessibilityRole="button"
                disabled={solved || tried.includes(i)}
                onPress={() => answer(i)}
                style={[s.wide, solved && i === q.answer && { backgroundColor: '#C6F6D5', borderColor: colors.primary }, tried.includes(i) && { backgroundColor: '#FFF1E6', opacity: 0.6 }]}
              >
                <Text style={s.choiceText}>{c}</Text>
              </Pressable>
            ))}
          </View>
          {hintIndex >= 0 && !solved ? <GuideSays text={hints[hintIndex]} mood="curious" /> : null}
          {message ? <GuideSays text={message} mood={solved ? 'proud' : 'caring'} /> : null}
          {!solved && <HintButton hints={hints} index={hintIndex} onUse={useHint} />}
          {solved && <Btn label={qi + 1 < passage.questions.length ? 'Next question ➜' : 'Finish ✨'} big onPress={nextQuestion} />}
        </>
      )}

      {phase === 'done' && (
        <>
          <GuideSays
            text={`You finished “${passage.title}”! ${firstTryRight} of ${passage.questions.length} were right on the first try. Every try helps your reading grow.`}
            mood="proud"
          />
          <Btn label="Read another ➜" big onPress={newPassage} />
          <P soft>{splitSentences(passage.text).length} sentences read.</P>
        </>
      )}
    </>
  );
}

const s = StyleSheet.create({
  skillCard: { backgroundColor: '#fff', borderRadius: radius, padding: 16, gap: 4, borderWidth: 2, borderColor: colors.line },
  skillTitle: { fontSize: font.title, fontFamily: fonts.heavy, color: colors.ink },
  skillBlurb: { fontSize: font.small, fontFamily: fonts.body, color: colors.inkSoft },
  title: { fontSize: font.title, fontFamily: fonts.heavy, color: colors.ink, textAlign: 'center' },
  note: { fontSize: font.small, fontFamily: fonts.bold, color: colors.calm, textAlign: 'center' },
  prompt: { fontSize: 26, fontFamily: fonts.heavy, color: colors.ink, textAlign: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  choice: { minWidth: 96, paddingVertical: 18, paddingHorizontal: 22, borderRadius: radius, backgroundColor: '#fff', borderWidth: 3, borderColor: colors.line, alignItems: 'center' },
  wide: { paddingVertical: 16, paddingHorizontal: 18, borderRadius: radius, backgroundColor: '#fff', borderWidth: 3, borderColor: colors.line },
  choiceText: { fontSize: 24, fontFamily: fonts.heavy, color: colors.ink },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  slot: { width: 46, height: 56, borderRadius: 12, borderWidth: 3, borderColor: colors.line, backgroundColor: '#FFFDF5', alignItems: 'center', justifyContent: 'center' },
  slotText: { fontSize: 30, fontFamily: fonts.heavy, color: colors.ink },
  tile: { width: 50, height: 56, borderRadius: 12, backgroundColor: '#FFE3C2', borderWidth: 3, borderColor: '#F5B971', alignItems: 'center', justifyContent: 'center' },
  tileText: { fontSize: 30, fontFamily: fonts.heavy, color: colors.ink },
  input: { alignSelf: 'stretch', backgroundColor: '#fff', borderWidth: 3, borderColor: colors.line, borderRadius: radius, padding: 14, fontSize: 28, fontFamily: fonts.heavy, color: colors.ink, textAlign: 'center' },
});
