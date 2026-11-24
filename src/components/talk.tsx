import React, { useCallback, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { askGuide, type TurnRequest, type TurnResult } from '../ai/client';
import { guide, type Mood } from '../character/persona';
import { canListen, speak, stopSpeaking, useListen } from '../lib/voice';
import { AGE_BANDS } from '../safety/ageBands';
import type { Generate } from '../safety/pipeline';
import type { ChatMessage, Helpline, Room, Task } from '../safety/types';
import { useStore } from '../state/store';
import { colors, font, radius, fonts } from '../theme';
import { Card, GuideSays, P } from './ui';

/** Hold-to-talk button, plus a keyboard for 8–12 (or whenever voice is unavailable). */
export function TalkBar({
  onSend,
  placeholder = 'Type your question…',
  disabled,
  dark,
}: {
  onSend: (text: string) => void;
  placeholder?: string;
  disabled?: boolean;
  dark?: boolean;
}) {
  const { state } = useStore();
  const band = state.profile?.band ?? '4-7';
  const [text, setText] = useState('');
  const { listening, partial, start, stop, available } = useListen((t) => onSend(t));
  const showTyping = AGE_BANDS[band].features.typing || !available;

  return (
    <View style={{ gap: 10 }}>
      {available ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={listening ? 'Listening. Let go to send.' : 'Hold to talk'}
          disabled={disabled}
          onPressIn={start}
          onPressOut={stop}
          style={[s.mic, listening && { backgroundColor: colors.accent }, disabled && { opacity: 0.5 }]}
        >
          <Text style={s.micEmoji}>{listening ? '👂' : '🎤'}</Text>
          <Text style={s.micText}>{listening ? partial || 'I’m listening…' : 'Hold to talk'}</Text>
        </Pressable>
      ) : null}
      {showTyping ? (
        <View style={s.typeRow}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={placeholder}
            placeholderTextColor={dark ? '#8892B8' : colors.inkSoft}
            style={[s.input, dark && { backgroundColor: '#2A3560', color: colors.nightInk, borderColor: '#3A4675' }]}
            maxLength={300}
            editable={!disabled}
            returnKeyType="send"
            onSubmitEditing={() => {
              if (text.trim()) {
                onSend(text.trim());
                setText('');
              }
            }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send"
            disabled={disabled || !text.trim()}
            onPress={() => {
              onSend(text.trim());
              setText('');
            }}
            style={[s.send, (disabled || !text.trim()) && { opacity: 0.4 }]}
          >
            <Text style={s.sendText}>➤</Text>
          </Pressable>
        </View>
      ) : null}
      {!canListen && band === '4-7' ? (
        <Text style={[s.note, dark && { color: colors.nightInk }]}>Voice needs a development build or a browser with speech support. A grown-up can help type.</Text>
      ) : null}
    </View>
  );
}

export function HelplineList({ lines }: { lines: Helpline[] }) {
  return (
    <View style={{ gap: 8 }}>
      {lines.map((h) => {
        const dialable = /\d/.test(h.phone);
        return (
          <Pressable
            key={h.name + h.phone}
            accessibilityRole={dialable ? 'link' : 'text'}
            accessibilityLabel={`${h.name}. ${h.forWhat}. ${h.phone}`}
            // Real helplines only. The practice dialer in Life Skills can never call.
            onPress={dialable ? () => Linking.openURL(`tel:${h.phone.replace(/[^\d+]/g, '')}`).catch(() => {}) : undefined}
            style={s.helpline}
          >
            <Text style={s.helpName}>{h.name}</Text>
            <Text style={s.helpFor}>{h.forWhat}</Text>
            <Text style={s.helpPhone}>
              📞 {h.phone}
              {h.text ? `   💬 text ${h.text}` : ''}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Shows any guide turn: answers, redirects, fallbacks, and disclosures with helplines. */
export function TurnView({ result, loading, dark }: { result: TurnResult | null; loading?: boolean; dark?: boolean }) {
  if (loading) return <GuideSays text="" loading dark={dark} />;
  if (!result) return null;
  if (result.kind === 'disclosure') {
    return (
      <Card style={{ borderColor: colors.calm, borderWidth: 2 }}>
        <GuideSays text={result.text} mood="caring" />
        <P>
          <Text style={{ fontFamily: fonts.heavy }}>You are not alone.</Text> These helpers are kind and free:
        </P>
        <HelplineList lines={result.helplines} />
      </Card>
    );
  }
  const mood: Mood = result.kind === 'answer' ? 'happy' : 'caring';
  return <GuideSays text={result.text} mood={mood} dark={dark} />;
}

/**
 * Room hook: sends a turn through the guarded pipeline, keeps a short history,
 * speaks answers aloud, and records flagged moments for redirects.
 */
export function useGuide(room: Room) {
  const { state, addFlag, updateProgress } = useStore();
  const band = state.profile?.band ?? '4-7';
  const [result, setResult] = useState<TurnResult | null>(null);
  const [loading, setLoading] = useState(false);
  const history = useRef<ChatMessage[]>([]);

  const send = useCallback(
    async (
      text: string,
      task: Task,
      extra: Partial<Pick<TurnRequest, 'context' | 'imageBase64' | 'bedtime'>> = {},
      opts: { speakIt?: boolean; keepHistory?: boolean; setMain?: boolean; local?: Generate } = {},
    ): Promise<TurnResult> => {
      const main = opts.setMain !== false;
      if (main) setLoading(true);
      stopSpeaking();
      const req: TurnRequest = {
        room,
        task,
        band,
        text,
        history: history.current,
        settings: {
          allowedTopics: state.settings.allowedTopics,
          blockedTopics: state.settings.blockedTopics,
          helplineRegion: state.settings.helplineRegion,
        },
        nickname: state.profile?.nickname || undefined,
        ...extra,
      };
      const r = await askGuide(req, opts.local);
      if (main) {
        setLoading(false);
        setResult(r);
      }
      if (r.kind === 'redirect' && r.notifyParent) addFlag(room, r.category, text);
      if (r.kind === 'answer' && opts.keepHistory !== false) {
        if (text) history.current.push({ role: 'child', text });
        if (r.text) history.current.push({ role: 'guide', text: r.text });
        history.current = history.current.slice(-8);
      }
      if (r.kind === 'disclosure') history.current = [];
      if (state.settings.voiceOn && opts.speakIt !== false && r.text) {
        speak(r.text, { band, bedtime: extra.bedtime });
      }
      if (room === 'ask' && text && r.kind === 'answer') {
        updateProgress((p) => ({ ...p, questionsAsked: p.questionsAsked + 1 }), { room, metric: 'question' });
      }
      return r;
    },
    [room, band, state.settings, state.profile, addFlag, updateProgress],
  );

  const reset = useCallback(() => {
    history.current = [];
    setResult(null);
    stopSpeaking();
  }, []);

  return { result, setResult, loading, send, reset, band, guideName: guide.name };
}

const s = StyleSheet.create({
  mic: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingVertical: 18,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  micEmoji: { fontSize: 30 },
  micText: { color: '#fff', fontSize: font.title, fontFamily: fonts.heavy, flexShrink: 1 },
  typeRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: radius,
    borderWidth: 2,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: font.body,
    color: colors.ink,
  },
  send: { backgroundColor: colors.primary, borderRadius: radius, width: 56, alignItems: 'center', justifyContent: 'center' },
  sendText: { color: '#fff', fontSize: 22, fontFamily: fonts.heavy },
  note: { fontSize: font.small, color: colors.inkSoft, textAlign: 'center' },
  helpline: { backgroundColor: '#EEF1FF', borderRadius: radius, padding: 12, gap: 2 },
  helpName: { fontSize: font.body, fontFamily: fonts.heavy, color: colors.night },
  helpFor: { fontSize: font.small, color: colors.inkSoft },
  helpPhone: { fontSize: font.body, fontFamily: fonts.bold, color: colors.calm, marginTop: 4 },
});
