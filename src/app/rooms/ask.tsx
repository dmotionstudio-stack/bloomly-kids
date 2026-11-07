/**
 * Ask Anything: voice-first curious questions with short, age-tuned answers,
 * a "wanna know something cool?" follow-up, and turning any answer into a
 * picture, a mini-quiz or a story.
 */
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import type { TurnResult } from '../../ai/client';
import { guide } from '../../character/persona';
import { Quiz } from '../../components/Quiz';
import { useAward } from '../../components/useAward';
import { TalkBar, TurnView, useGuide } from '../../components/talk';
import { Btn, Card, Chip, GuideSays, P, Screen, styles } from '../../components/ui';
import { findFact, type QuizQuestion } from '../../content/library';
import { useStore } from '../../state/store';
import { roomInfo, fonts } from '../../theme';

const SUGGESTIONS = ['Why is the sky blue?', 'How do bees make honey?', 'Why do cats purr?', 'What makes a rainbow?', 'How do plants grow?', 'Are birds dinosaurs?'];

type Extra =
  | { kind: 'cool'; result: TurnResult }
  | { kind: 'quiz'; questions: QuizQuestion[] }
  | { kind: 'picture'; title: string; scene: string[]; caption: string }
  | { kind: 'story'; result: TurnResult }
  | { kind: 'oops'; result: TurnResult };

export default function AskRoom() {
  const info = roomInfo.ask;
  const { state, updateProgress } = useStore();
  const { award, cheer } = useAward();
  const { result, loading, send } = useGuide('ask');
  const [question, setQuestion] = useState('');
  const [factId, setFactId] = useState<string | undefined>();
  const [extra, setExtra] = useState<Extra | null>(null);
  const [extraLoading, setExtraLoading] = useState(false);

  async function ask(q: string) {
    setQuestion(q);
    setExtra(null);
    const fact = findFact(q);
    setFactId(fact?.id);
    const r = await send(q, 'answer', { context: fact ? { factId: fact.id, fact: fact.answer['8-12'] } : undefined });
    if (r.kind === 'answer') {
      if (!award('first-question') && state.progress.questionsAsked + 1 >= 5) award('curious-5');
    }
    if (r.kind === 'answer' && fact) {
      updateProgress((p) => ({ ...p, topics: { ...p.topics, [fact.topic]: (p.topics[fact.topic] ?? 0) + 1 } }));
    }
  }

  async function more(kind: 'cool' | 'quiz' | 'picture' | 'story') {
    setExtraLoading(true);
    const task = kind === 'cool' ? 'cool_fact' : kind === 'story' ? 'story_from' : kind;
    const r = await send('', task, { context: factId ? { factId } : undefined }, { speakIt: kind !== 'quiz' && kind !== 'picture', keepHistory: false, setMain: false });
    setExtraLoading(false);
    if (r.kind !== 'answer') return setExtra({ kind: 'oops', result: r });
    if (kind === 'quiz') {
      const qs = (r.data as { questions?: QuizQuestion[] })?.questions ?? [];
      setExtra({ kind: 'quiz', questions: qs.slice(0, 3) });
    } else if (kind === 'picture') {
      const d = r.data as { title?: string; scene?: string[]; caption?: string };
      setExtra({ kind: 'picture', title: d.title ?? 'My picture', scene: d.scene ?? ['🌼'], caption: d.caption ?? '' });
    } else setExtra({ kind, result: r });
  }

  const answered = result?.kind === 'answer';

  return (
    <Screen title={info.title} emoji={info.emoji} bg="#F3FAFF">
      {!result && !loading && <GuideSays text={`Ask me anything! I love questions. What are you wondering about?`} mood="curious" />}
      {question ? (
        <View style={{ alignSelf: 'flex-end', maxWidth: '85%' }}>
          <Card style={{ backgroundColor: '#E1F0FF' }}>
            <P>{question}</P>
          </Card>
        </View>
      ) : null}
      <TurnView result={result} loading={loading} />

      {answered && (
        <View style={{ gap: 10 }}>
          <Btn label={`✨ ${guide.catchphrases.coolFact}`} kind="soft" onPress={() => more('cool')} />
          <View style={styles.row}>
            <Btn label="🖼️ Make a picture" kind="ghost" onPress={() => more('picture')} style={{ flexGrow: 1 }} />
            <Btn label="❓ Mini-quiz" kind="ghost" onPress={() => more('quiz')} style={{ flexGrow: 1 }} />
            <Btn label="📖 Make a story" kind="ghost" onPress={() => more('story')} style={{ flexGrow: 1 }} />
          </View>
        </View>
      )}

      {extraLoading && <GuideSays text="" loading />}
      {extra?.kind === 'cool' || extra?.kind === 'story' || extra?.kind === 'oops' ? <TurnView result={extra.result} /> : null}
      {extra?.kind === 'quiz' && (
        <Quiz
          questions={extra.questions}
          onDone={(score) => {
            updateProgress((p) => p, { room: 'ask', metric: 'quiz_score', value: score });
            if (score === extra.questions.length && !award('quiz-star')) cheer();
          }}
        />
      )}
      {extra?.kind === 'picture' && (
        <Card style={{ alignItems: 'center', backgroundColor: '#FFFDF5' }}>
          <Text style={{ fontSize: 20, fontFamily: fonts.heavy }}>{extra.title}</Text>
          <Text style={{ fontSize: 64, textAlign: 'center', letterSpacing: 6 }}>{extra.scene.join(' ')}</Text>
          <P soft>{extra.caption}</P>
          {/* TODO(image-generation): swap this curated sticker scene for a moderated image model (prompt word-filter + image safety check) behind the Edge Function. */}
        </Card>
      )}

      <View style={{ gap: 8, marginTop: 8 }}>
        <View style={styles.row}>
          {SUGGESTIONS.map((sug) => (
            <Chip key={sug} label={sug} onPress={() => ask(sug)} />
          ))}
        </View>
        <TalkBar onSend={ask} disabled={loading} placeholder="Ask a question…" />
      </View>
    </Screen>
  );
}
