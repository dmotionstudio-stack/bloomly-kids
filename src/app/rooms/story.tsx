/**
 * Story Time: read-along stories with word highlighting, co-writing a story
 * by picking a hero, setting and problem, and a bedtime mode with a calm
 * voice, a dimmed screen and no "one more" hooks.
 */
import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BloomFace } from '../../character/BloomFace';
import { guide, pick } from '../../character/persona';
import { ReadAlong } from '../../components/ReadAlong';
import { TalkBar, TurnView, useGuide } from '../../components/talk';
import { useAward } from '../../components/useAward';
import { Btn, Card, Chip, GuideSays, H, P, Screen, styles, Toggle } from '../../components/ui';
import { cowrite, storiesFor, type Pick, type Story } from '../../content/library';
import { AGE_BANDS } from '../../safety/ageBands';
import type { TurnResult } from '../../safety/pipeline';
import { useStore } from '../../state/store';
import { colors, font, roomInfo, fonts } from '../../theme';

type Mode = { kind: 'menu' } | { kind: 'read'; story: Story; page: number } | { kind: 'pick' } | { kind: 'write' } | { kind: 'goodnight' };

export default function StoryRoom() {
  const info = roomInfo.story;
  const { state, updateProgress } = useStore();
  const { award, cheer } = useAward();
  const band = state.profile?.band ?? '4-7';
  const voiceOn = state.settings.voiceOn;
  const [bedtime, setBedtime] = useState(false);
  const [mode, setMode] = useState<Mode>({ kind: 'menu' });
  const dark = bedtime;

  // co-write state
  const [hero, setHero] = useState<Pick | null>(null);
  const [setting, setSetting] = useState<Pick | null>(null);
  const [problem, setProblem] = useState<Pick | null>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [choices, setChoices] = useState<string[]>([]);
  const [picks, setPicks] = useState<string[]>([]);
  const [issue, setIssue] = useState<TurnResult | null>(null);
  const { loading, send } = useGuide('story');
  const totalPages = AGE_BANDS[band].features.cowriteTurns + 1;

  async function writePage(page: number, nextPicks: string[], childIdea = '') {
    const r = await send(
      childIdea,
      'cowrite',
      { context: { hero, setting, problem, page, totalPages, picks: nextPicks }, bedtime },
      { speakIt: false, keepHistory: false },
    );
    if (r.kind !== 'answer') {
      setIssue(r);
      return;
    }
    setIssue(null);
    const d = r.data as { page?: string; choices?: string[] };
    setPages((p) => [...p, d.page ?? '']);
    setChoices(d.choices ?? []);
    if (!d.choices?.length) {
      updateProgress((p) => ({ ...p, storiesWritten: p.storiesWritten + 1 }), { room: 'story', metric: 'story_written' });
      // Bedtime stays calm: a quiet sticker, no confetti.
      if (!award('story-writer', { quiet: bedtime }) && !bedtime) cheer();
    }
  }

  function startWriting() {
    setPages([]);
    setPicks([]);
    setChoices([]);
    setMode({ kind: 'write' });
    writePage(0, []);
  }

  function choose(c: string, isIdea = false) {
    const next = [...picks, c];
    setPicks(next);
    writePage(pages.length, next, isIdea ? c : '');
  }

  function finishStory(story: Story) {
    updateProgress(
      (p) => ({ ...p, storiesRead: p.storiesRead.includes(story.id) ? p.storiesRead : [...p.storiesRead, story.id] }),
      { room: 'story', metric: 'story_read' },
    );
    if (bedtime) award('bedtime', { quiet: true });
    else if (!award('story-read')) cheer();
    // Bedtime never offers another story: it ends with goodnight.
    setMode(bedtime ? { kind: 'goodnight' } : { kind: 'menu' });
  }

  const bg = dark ? colors.night : '#FAF5FF';
  const list = storiesFor(band, bedtime);

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <Screen title={bedtime ? 'Bedtime Stories' : info.title} emoji={bedtime ? '🌙' : info.emoji} bg={bg} dark={dark}>
        {mode.kind === 'menu' && (
          <>
            <GuideSays
              dark={dark}
              mood={bedtime ? 'sleepy' : 'happy'}
              text={bedtime ? pick(guide.catchphrases.bedtime) : 'Shall we read a story together, or make up a brand new one?'}
            />
            <Card style={dark ? s.darkCard : undefined}>
              <Toggle on={bedtime} onPress={() => setBedtime(!bedtime)} label="🌙 Bedtime mode: calm voice, dim screen, one story, then goodnight" />
            </Card>
            <H dark={dark}>Read along</H>
            {list.map((st) => (
              <Btn key={st.id} label={`${st.emoji}  ${st.title}`} kind={dark ? 'calm' : 'soft'} big onPress={() => setMode({ kind: 'read', story: st, page: 0 })} />
            ))}
            <H dark={dark}>Make a story together</H>
            <Btn label="✍️ Pick a hero, a place and a problem" kind={dark ? 'calm' : 'primary'} big onPress={() => setMode({ kind: 'pick' })} />
          </>
        )}

        {mode.kind === 'read' && (
          <Card style={dark ? s.darkCard : undefined}>
            <Text style={[s.storyTitle, dark && { color: colors.nightInk }]}>
              {mode.story.emoji} {mode.story.title}
            </Text>
            <P soft dark={dark}>
              Page {mode.page + 1} of {mode.story.pages.length}
            </P>
            <ReadAlong text={mode.story.pages[mode.page]} band={band} bedtime={bedtime} dark={dark} voiceOn={voiceOn} />
            <View style={styles.row}>
              {mode.page > 0 && <Btn label="‹ Back a page" kind="ghost" onPress={() => setMode({ ...mode, page: mode.page - 1 })} style={{ flexGrow: 1 }} />}
              {mode.page + 1 < mode.story.pages.length ? (
                <Btn label="Next page ›" kind={dark ? 'calm' : 'primary'} onPress={() => setMode({ ...mode, page: mode.page + 1 })} style={{ flexGrow: 1 }} />
              ) : (
                <Btn label={bedtime ? 'Goodnight 🌙' : 'The end ✨'} kind={dark ? 'calm' : 'primary'} onPress={() => finishStory(mode.story)} style={{ flexGrow: 1 }} />
              )}
            </View>
          </Card>
        )}

        {mode.kind === 'pick' && (
          <>
            <PickRow title="Who is the hero?" options={cowrite.heroes} value={hero} onPick={setHero} dark={dark} />
            <PickRow title="Where does it happen?" options={cowrite.settings} value={setting} onPick={setSetting} dark={dark} />
            <PickRow title="What is the problem?" options={cowrite.problems} value={problem} onPick={setProblem} dark={dark} />
            <Btn label="Start our story ✨" big disabled={!hero || !setting || !problem} kind={dark ? 'calm' : 'primary'} onPress={startWriting} />
          </>
        )}

        {mode.kind === 'write' && (
          <>
            {pages.map((p, i) => (
              <Card key={i} style={dark ? s.darkCard : undefined}>
                <ReadAlong text={p} band={band} bedtime={bedtime} dark={dark} voiceOn={voiceOn} />
              </Card>
            ))}
            {loading && <GuideSays text="" loading dark={dark} />}
            {issue && <TurnView result={issue} dark={dark} />}
            {!loading && choices.length > 0 && (
              <Card style={dark ? s.darkCard : undefined}>
                <P dark={dark}>What happens next?</P>
                {choices.map((c) => (
                  <Btn key={c} label={c} kind={dark ? 'calm' : 'soft'} onPress={() => choose(c)} />
                ))}
                <P soft dark={dark}>
                  Or say your own idea:
                </P>
                <TalkBar onSend={(t) => choose(t, true)} placeholder="My idea is…" dark={dark} />
              </Card>
            )}
            {!loading && pages.length > 0 && choices.length === 0 && !issue && (
              <Btn
                label={bedtime ? 'Goodnight 🌙' : 'Back to stories'}
                kind={dark ? 'calm' : 'primary'}
                onPress={() => setMode(bedtime ? { kind: 'goodnight' } : { kind: 'menu' })}
              />
            )}
          </>
        )}

        {mode.kind === 'goodnight' && (
          <View style={{ alignItems: 'center', gap: 16, paddingTop: 40 }}>
            <BloomFace size={150} mood="sleepy" />
            <Text style={[s.storyTitle, { color: colors.nightInk }]}>Goodnight, {state.profile?.nickname || 'friend'}.</Text>
            <P dark>Close your eyes and think of one nice thing from today.</P>
            <Btn label="Close" kind="calm" onPress={() => router.replace('/')} />
          </View>
        )}
      </Screen>
      {/* Dims the whole screen in bedtime mode; touches pass through. */}
      {bedtime && <View pointerEvents="none" style={s.dim} />}
    </View>
  );
}

function PickRow({ title, options, value, onPick, dark }: { title: string; options: Pick[]; value: Pick | null; onPick: (p: Pick) => void; dark?: boolean }) {
  return (
    <Card style={dark ? s.darkCard : undefined}>
      <P dark={dark}>{title}</P>
      <View style={styles.row}>
        {options.map((o) => (
          <Chip key={o.id} label={`${o.emoji} ${o.label}`} selected={value?.id === o.id} onPress={() => onPick(o)} />
        ))}
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  darkCard: { backgroundColor: '#232D52', borderColor: '#33406E' },
  storyTitle: { fontSize: font.title, fontFamily: fonts.heavy, color: colors.ink },
  dim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,10,0.35)' },
});
