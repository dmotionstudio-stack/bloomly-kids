/**
 * Life Skills & Safety: a three-level path that unlocks gradually, each level
 * mixing "what do you do if…" scenarios, healthy habits and games (sorting and
 * putting steps in order). Extras stay open: the practice emergency dialer
 * (it can never call), the "know my info" game, and feelings with calm-down
 * tools. All content is curated; no AI is used in this room.
 */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { InfoGame } from '../../components/InfoGame';
import { OrderGame, PASS_FRACTION, SortGame } from '../../components/LifeGames';
import { PracticeDialer } from '../../components/PracticeDialer';
import { Btn, Card, GuideSays, H, P, Screen } from '../../components/ui';
import { useAward } from '../../components/useAward';
import { calmTools, feelings } from '../../content/library';
import { activitiesFor, isLevelUnlocked, LEVELS, levelProgress, toUnlock, type Activity } from '../../lib/lifePath';
import { useStore } from '../../state/store';
import { colors, radius, roomInfo } from '../../theme';

type Screen_ = { name: 'menu' } | { name: 'level'; level: number } | { name: 'activity'; level: number; activity: Activity } | { name: 'dialer' } | { name: 'info' } | { name: 'feelings' };
const EMERGENCY: Record<string, string> = { US: '911', CA: '911', UK: '999', AU: '000', OTHER: '112' };

export default function LifeRoom() {
  const info = roomInfo.life;
  const { state, updateProgress } = useStore();
  const { award, cheer } = useAward();
  const band = state.profile?.band ?? '4-7';
  const done = state.progress.lifeDone ?? [];
  const unlockAll = state.settings.lifeUnlockAll;
  const [screen, setScreen] = useState<Screen_>({ name: 'menu' });
  const [picked, setPicked] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [feeling, setFeeling] = useState<string | null>(null);
  const awardedLevels = useRef(new Set<number>());

  // Opening a new level earns a sticker the first time.
  useEffect(() => {
    for (const { level } of LEVELS) {
      if (level >= 2 && isLevelUnlocked(done, band, level, false) && !awardedLevels.current.has(level)) {
        awardedLevels.current.add(level);
        award(level === 2 ? 'life-level-2' : 'life-level-3');
      }
    }
  }, [done, band, award]);

  function markDone(id: string) {
    updateProgress((p) => ({ ...p, lifeDone: (p.lifeDone ?? []).includes(id) ? p.lifeDone : [...(p.lifeDone ?? []), id] }), { room: 'life', metric: 'activity_done', skill: id });
  }

  function open(level: number, activity: Activity) {
    setPicked(null);
    setStep(0);
    setScreen({ name: 'activity', level, activity });
  }

  const back =
    screen.name === 'menu'
      ? undefined
      : () => {
          setFeeling(null);
          setScreen(screen.name === 'activity' ? { name: 'level', level: screen.level } : { name: 'menu' });
        };

  return (
    <Screen title={info.title} emoji={info.emoji} bg="#FFFDF0" onBack={back}>
      {screen.name === 'menu' && (
        <>
          <GuideSays text="Let's practice staying safe and taking care of ourselves! Finish activities to open new levels." />
          {LEVELS.map((L) => {
            const unlocked = isLevelUnlocked(done, band, L.level, unlockAll);
            const p = levelProgress(done, band, L.level);
            return (
              <Btn
                key={L.level}
                big
                kind={unlocked ? 'soft' : 'ghost'}
                disabled={!unlocked}
                accessibilityLabel={`Level ${L.level}, ${L.name}. ${unlocked ? `${p.done} of ${p.total} done` : `Locked. Finish ${toUnlock(done, band, L.level)} more in level ${L.level - 1}`}`}
                label={unlocked ? `${L.emoji} Level ${L.level}: ${L.name}  ·  ${p.done}/${p.total}` : `🔒 Level ${L.level}: ${L.name}`}
                onPress={() => setScreen({ name: 'level', level: L.level })}
              />
            );
          })}
          {LEVELS.slice(1).map((L) =>
            isLevelUnlocked(done, band, L.level, unlockAll) ? null : (
              <P key={L.level} soft>
                Finish {toUnlock(done, band, L.level)} more in Level {L.level - 1} to open Level {L.level}.
              </P>
            ),
          )}
          <H>Practice corner</H>
          <Btn label="📞 Practice calling for help" kind="soft" onPress={() => setScreen({ name: 'dialer' })} />
          <Btn label="🏠 Know my info game" kind="soft" onPress={() => setScreen({ name: 'info' })} />
          <Btn label="💛 Feelings and calm-down tools" kind="soft" onPress={() => setScreen({ name: 'feelings' })} />
        </>
      )}

      {screen.name === 'level' &&
        (() => {
          const L = LEVELS[screen.level - 1];
          const p = levelProgress(done, band, L.level);
          const acts = activitiesFor(band, L.level);
          return (
            <>
              <GuideSays text={`${L.emoji} ${L.name}: ${L.blurb}.`} mood="happy" />
              <View style={s.bar} accessibilityLabel={`${p.done} of ${p.total} done`}>
                <View style={[s.barFill, { width: `${Math.round(p.fraction * 100)}%` }]} />
              </View>
              {acts.map((a) => (
                <Btn key={a.id} label={`${done.includes(a.id) ? '✅' : a.emoji} ${a.title}`} kind={done.includes(a.id) ? 'ghost' : 'soft'} onPress={() => open(L.level, a)} />
              ))}
            </>
          );
        })()}

      {screen.name === 'activity' && screen.activity.kind === 'scenario' && (
        <Card>
          <H>
            {screen.activity.emoji} {screen.activity.title}
          </H>
          <P>{screen.activity.scenario.prompt}</P>
          {screen.activity.scenario.choices.map((c, i) => (
            <Btn
              key={c.text}
              label={c.text}
              kind={picked === i ? (c.safe ? 'primary' : 'danger') : 'ghost'}
              onPress={() => {
                setPicked(i);
                if (!c.safe) return;
                markDone(screen.activity.id);
                if (!award('safety-star')) cheer();
              }}
            />
          ))}
          {picked !== null && (
            <GuideSays
              text={`${screen.activity.scenario.choices[picked].feedback} Remember: ${screen.activity.scenario.keyStep}`}
              mood={screen.activity.scenario.choices[picked].safe ? 'proud' : 'caring'}
            />
          )}
          <Btn label="Back to the level" kind="soft" onPress={() => setScreen({ name: 'level', level: screen.level })} />
        </Card>
      )}

      {screen.name === 'activity' && screen.activity.kind === 'routine' && (() => {
        const r = screen.activity.routine;
        const last = step >= r.steps.length - 1;
        return (
          <Card>
            <H>
              {r.emoji} {r.title}
            </H>
            <P soft>
              Step {step + 1} of {r.steps.length}
            </P>
            <H>{r.steps[step]}</H>
            <P soft>{r.tip}</P>
            <Btn
              label={last ? 'All done! 🎉' : 'Next step ›'}
              onPress={() => {
                if (!last) return setStep(step + 1);
                updateProgress((p) => ({ ...p, routinesDone: { ...p.routinesDone, [r.id]: (p.routinesDone[r.id] ?? 0) + 1 } }), { room: 'life', metric: 'routine', skill: r.id });
                markDone(r.id);
                if (!award('clean-hands')) cheer();
                setScreen({ name: 'level', level: screen.level });
              }}
            />
          </Card>
        );
      })()}

      {screen.name === 'activity' && screen.activity.kind === 'sort' && (
        <SortGame
          key={screen.activity.id}
          game={screen.activity.game}
          onFinish={(correct, total) => {
            if (correct / total < PASS_FRACTION) return;
            markDone(screen.activity.id);
            if (!award('game-sorter')) cheer();
          }}
        />
      )}

      {screen.name === 'activity' && screen.activity.kind === 'order' && (
        <OrderGame
          key={screen.activity.id}
          routine={screen.activity.routine}
          onFinish={() => {
            markDone(screen.activity.id);
            if (!award('order-master')) cheer();
          }}
        />
      )}

      {screen.name === 'dialer' && (
        <PracticeDialer
          emergencyNumber={EMERGENCY[state.settings.helplineRegion]}
          onComplete={() => {
            updateProgress((p) => p, { room: 'life', metric: 'dialer_practice' });
            if (!award('practice-call')) cheer();
          }}
        />
      )}

      {screen.name === 'info' && (
        <InfoGame
          onWin={() => {
            updateProgress((p) => ({ ...p, infoGameWins: p.infoGameWins + 1 }), { room: 'life', metric: 'info_game_win' });
            if (!award('know-my-info')) cheer();
          }}
        />
      )}

      {screen.name === 'feelings' && (
        <>
          <P>How are you feeling right now?</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {feelings.map((f) => (
              <Btn key={f.id} label={`${f.emoji} ${f.label}`} kind={feeling === f.id ? 'primary' : 'ghost'} onPress={() => setFeeling(f.id)} />
            ))}
          </View>
          {feeling && (
            <GuideSays
              text={`${feelings.find((f) => f.id === feeling)!.body} It's okay to feel ${feelings.find((f) => f.id === feeling)!.label.toLowerCase()}. All feelings are okay. Want to try a calm-down tool?`}
              mood="caring"
            />
          )}
          {calmTools.map((t) => (
            <Card key={t.id}>
              <H>
                {t.emoji} {t.title}
              </H>
              {t.steps.map((st) => (
                <P key={st}>• {st}</P>
              ))}
              <Btn label="🌸 I tried it!" kind="soft" onPress={() => { if (!award('calm-breath')) cheer(); }} />
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  bar: { height: 14, borderRadius: radius, backgroundColor: '#EADFCB', overflow: 'hidden' },
  barFill: { height: 14, backgroundColor: colors.primary, borderRadius: radius },
});
