/**
 * Create Studio: draw, tell the guide about the drawing, and turn it into a
 * story, a creature or a song. Creations go to a private gallery on this
 * device. There is no share button here: only a parent can share, from the
 * Grown-ups area.
 */
import React, { useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { guide } from '../../character/persona';
import { CANVAS, colorNames, DrawingCanvas, DrawingThumb } from '../../components/DrawingCanvas';
import { filterInput } from '../../safety/inputFilter';
import { TalkBar, TurnView, useGuide } from '../../components/talk';
import { useAward } from '../../components/useAward';
import { Btn, Card, GuideSays, H, P, Screen, styles } from '../../components/ui';
import type { TurnResult } from '../../safety/pipeline';
import { useStore } from '../../state/store';
import type { GalleryItem, Stroke } from '../../state/types';
import { roomInfo } from '../../theme';

type Kind = 'story' | 'creature' | 'song';

export default function CreateRoom() {
  const info = roomInfo.create;
  const { state, update, updateProgress } = useStore();
  const { award, cheer } = useAward();
  const { width } = useWindowDimensions();
  const size = Math.min(width - 48, CANVAS);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [description, setDescription] = useState('');
  const [made, setMade] = useState<{ kind: Kind; result: TurnResult } | null>(null);
  const [saved, setSaved] = useState(false);
  const { loading, send } = useGuide('create');

  async function make(kind: Kind) {
    setSaved(false);
    const r = await send(description, kind, { context: { description, colors: colorNames(strokes) } }, { keepHistory: false, speakIt: kind !== 'creature' });
    setMade({ kind, result: r });
  }

  /** Check the description right away so a disclosure or redirect is answered immediately. */
  async function describe(t: string) {
    const v = filterInput(t, state.profile?.band ?? '4-7', state.settings);
    if (v.kind !== 'ok') {
      setMade({ kind: 'story', result: await send(t, 'story', {}, { keepHistory: false }) });
      return;
    }
    setDescription(t);
  }

  function save() {
    if (!made || made.result.kind !== 'answer') return;
    // Strokes are stored at canvas scale so thumbnails render the same on any screen.
    const k = CANVAS / size;
    const scaled = strokes.map((st) => ({ ...st, d: st.d.replace(/-?\d+(\.\d+)?/g, (n) => (Number(n) * k).toFixed(1)) }));
    const item: GalleryItem = {
      id: `${Date.now()}`,
      at: new Date().toISOString(),
      strokes: scaled,
      description,
      kind: made.kind,
      result: made.result.data ?? made.result.text,
    };
    update((s) => ({ ...s, gallery: [item, ...s.gallery].slice(0, 100) }));
    updateProgress((p) => ({ ...p, creations: p.creations + 1 }), { room: 'create', metric: `made_${made.kind}` });
    setSaved(true);
    if (!award('artist')) cheer();
  }

  function restart() {
    setStrokes([]);
    setDescription('');
    setMade(null);
    setSaved(false);
  }

  const creature = made?.kind === 'creature' && made.result.kind === 'answer' ? (made.result.data as Record<string, string>) : null;

  return (
    <Screen title={info.title} emoji={info.emoji} bg="#FFF5F8">
      <GuideSays text={strokes.length ? 'Ooh, I love it! Tell me about your drawing.' : 'Draw anything you like! Then we can turn it into a story, a creature or a song.'} mood="happy" />
      <DrawingCanvas strokes={strokes} onChange={setStrokes} size={size} />
      <View style={styles.row}>
        <Btn label="↩️ Undo" kind="ghost" onPress={() => setStrokes(strokes.slice(0, -1))} disabled={!strokes.length} style={{ flexGrow: 1 }} />
        <Btn label="🧽 Start over" kind="ghost" onPress={restart} style={{ flexGrow: 1 }} />
      </View>

      {strokes.length > 0 && (
        <Card>
          {description ? <P>“{description}”</P> : <P soft>What did you draw?</P>}
          <TalkBar onSend={describe} placeholder="It's a…" disabled={loading} />
          <View style={styles.row}>
            <Btn label="📖 Story" onPress={() => make('story')} disabled={loading} style={{ flexGrow: 1 }} />
            <Btn label="🐾 Creature" onPress={() => make('creature')} disabled={loading} style={{ flexGrow: 1 }} />
            <Btn label="🎵 Song" onPress={() => make('song')} disabled={loading} style={{ flexGrow: 1 }} />
          </View>
        </Card>
      )}

      {loading && <GuideSays text="" loading />}
      {made && !loading && (
        <>
          {creature ? (
            <Card style={{ backgroundColor: '#FFFDF5' }}>
              <H>🐾 {creature.name}</H>
              <P>🏡 Lives in {creature.home}</P>
              <P>✨ Power: {creature.power}</P>
              <P>🍽️ Favorite food: {creature.favoriteFood}</P>
              <P soft>{creature.friendlyFact}</P>
            </Card>
          ) : (
            <TurnView result={made.result} />
          )}
          {made.result.kind === 'answer' && (
            <Btn label={saved ? '✅ Saved to my gallery' : '💾 Save to my gallery'} kind="soft" onPress={save} disabled={saved} />
          )}
        </>
      )}

      {state.gallery.length > 0 && (
        <View style={{ gap: 8 }}>
          <H>My private gallery</H>
          <P soft>Only you and your grown-up can see these. {guide.name} keeps them safe here.</P>
          <ScrollView horizontal contentContainerStyle={{ gap: 10 }}>
            {state.gallery.map((g) => (
              <Card key={g.id} style={{ padding: 8, alignItems: 'center' }}>
                <DrawingThumb strokes={g.strokes} size={96} canvas={CANVAS} />
                <Text>{g.kind === 'story' ? '📖' : g.kind === 'song' ? '🎵' : '🐾'}</Text>
              </Card>
            ))}
          </ScrollView>
        </View>
      )}
    </Screen>
  );
}
