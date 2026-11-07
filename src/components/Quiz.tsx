import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { guide, pick } from '../character/persona';
import type { QuizQuestion } from '../content/library';
import { colors, font, radius, fonts } from '../theme';
import { Btn, Card, P } from './ui';

/** Mini-quiz: a point per right answer, a star at 3/3, and praise for every try. */
export function Quiz({ questions, onDone }: { questions: QuizQuestion[]; onDone?: (score: number) => void }) {
  const [i, setI] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const q = questions[i];

  if (!questions.length) return null;
  if (finished) {
    const perfect = score === questions.length;
    return (
      <Card style={{ alignItems: 'center' }}>
        <Text style={{ fontSize: 48 }}>{perfect ? '⭐' : '🌱'}</Text>
        <Text style={s.big}>
          {score} / {questions.length} points
        </Text>
        <P>{perfect ? 'You earned a star! Amazing listening!' : pick(guide.catchphrases.praiseEffort)}</P>
      </Card>
    );
  }
  return (
    <Card>
      <P soft>
        Question {i + 1} of {questions.length}
      </P>
      <Text style={s.q}>{q.q}</Text>
      <View style={{ gap: 8 }}>
        {q.choices.map((c, idx) => {
          const isRight = chosen !== null && idx === q.answer;
          const isWrong = chosen === idx && idx !== q.answer;
          return (
            <Pressable
              key={c}
              accessibilityRole="button"
              disabled={chosen !== null}
              onPress={() => {
                setChosen(idx);
                if (idx === q.answer) setScore((n) => n + 1);
              }}
              style={[s.choice, isRight && { backgroundColor: '#C6F6D5', borderColor: colors.primary }, isWrong && { backgroundColor: '#FFE4E1' }]}
            >
              <Text style={s.choiceText}>
                {isRight ? '✅ ' : isWrong ? '🌱 ' : ''}
                {c}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {chosen !== null && (
        <>
          <P>{chosen === q.answer ? 'Yes! You got it!' : 'Good try! The green one is right. Now you know!'}</P>
          <Btn
            label={i + 1 < questions.length ? 'Next question' : 'See my points'}
            onPress={() => {
              if (i + 1 < questions.length) {
                setI(i + 1);
                setChosen(null);
              } else {
                setFinished(true);
                onDone?.(score);
              }
            }}
          />
        </>
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  q: { fontSize: font.title, fontFamily: fonts.heavy, color: colors.ink },
  big: { fontSize: font.big, fontFamily: fonts.heavy, color: colors.ink },
  choice: { borderWidth: 2, borderColor: colors.line, borderRadius: radius, padding: 14, backgroundColor: '#fff' },
  choiceText: { fontSize: font.body, color: colors.ink, fontFamily: fonts.bold },
});
