/**
 * Life Skills & Safety: "what do you do if…" scenarios, a practice emergency
 * dialer that can never call, the "know my info" game, routines, and feelings
 * with calm-down tools. All content is curated; no AI is used in this room.
 */
import React, { useState } from 'react';
import { View } from 'react-native';
import { InfoGame } from '../../components/InfoGame';
import { useAward } from '../../components/useAward';
import { PracticeDialer } from '../../components/PracticeDialer';
import { Btn, Card, GuideSays, H, P, Screen } from '../../components/ui';
import { calmTools, feelings, routines, scenarios, type Scenario } from '../../content/library';
import { useStore } from '../../state/store';
import { roomInfo } from '../../theme';

type View_ = 'menu' | 'scenarios' | 'dialer' | 'info' | 'routines' | 'feelings';
const EMERGENCY: Record<string, string> = { US: '911', CA: '911', UK: '999', AU: '000', OTHER: '112' };

export default function LifeRoom() {
  const info = roomInfo.life;
  const { state, updateProgress } = useStore();
  const { award, cheer } = useAward();
  const band = state.profile?.band ?? '4-7';
  const [view, setView] = useState<View_>('menu');
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [step, setStep] = useState<{ id: string; i: number } | null>(null);
  const [feeling, setFeeling] = useState<string | null>(null);
  const back = () => (view === 'menu' ? undefined : () => { setView('menu'); setScenario(null); setStep(null); setFeeling(null); });

  return (
    <Screen title={info.title} emoji={info.emoji} bg="#FFFDF0" onBack={back()}>
      {view === 'menu' && (
        <>
          <GuideSays text="Let's practice staying safe and taking care of ourselves!" />
          <Btn label="🤔 What do you do if…" big kind="soft" onPress={() => setView('scenarios')} />
          <Btn label="📞 Practice calling for help" big kind="soft" onPress={() => setView('dialer')} />
          <Btn label="🏠 Know my info game" big kind="soft" onPress={() => setView('info')} />
          <Btn label="🧼 Healthy habits" big kind="soft" onPress={() => setView('routines')} />
          <Btn label="💛 Feelings and calm-down tools" big kind="soft" onPress={() => setView('feelings')} />
        </>
      )}

      {view === 'scenarios' && !scenario &&
        scenarios.filter((s) => s.bands.includes(band)).map((s) => (
          <Btn key={s.id} label={`${s.emoji} ${s.title}`} kind="soft" onPress={() => { setScenario(s); setPicked(null); }} />
        ))}
      {view === 'scenarios' && scenario && (
        <Card>
          <H>{scenario.emoji} {scenario.title}</H>
          <P>{scenario.prompt}</P>
          {scenario.choices.map((c, i) => (
            <Btn
              key={c.text}
              label={c.text}
              kind={picked === i ? (c.safe ? 'primary' : 'danger') : 'ghost'}
              onPress={() => {
                setPicked(i);
                if (c.safe && !award('safety-star')) cheer();
                if (c.safe) updateProgress((p) => ({ ...p, scenariosDone: p.scenariosDone.includes(scenario.id) ? p.scenariosDone : [...p.scenariosDone, scenario.id] }), { room: 'life', metric: 'scenario', skill: scenario.id });
              }}
            />
          ))}
          {picked !== null && <GuideSays text={`${scenario.choices[picked].feedback} Remember: ${scenario.keyStep}`} mood={scenario.choices[picked].safe ? 'proud' : 'caring'} />}
          <Btn label="Another one" kind="soft" onPress={() => setScenario(null)} />
        </Card>
      )}

      {view === 'dialer' && (
        <PracticeDialer
          emergencyNumber={EMERGENCY[state.settings.helplineRegion]}
          onComplete={() => {
            updateProgress((p) => p, { room: 'life', metric: 'dialer_practice' });
            if (!award('practice-call')) cheer();
          }}
        />
      )}

      {view === 'info' && (
        <InfoGame
          onWin={() => {
            updateProgress((p) => ({ ...p, infoGameWins: p.infoGameWins + 1 }), { room: 'life', metric: 'info_game_win' });
            if (!award('know-my-info')) cheer();
          }}
        />
      )}

      {view === 'routines' && !step && routines.map((r) => (
        <Btn key={r.id} label={`${r.emoji} ${r.title}`} kind="soft" onPress={() => setStep({ id: r.id, i: 0 })} />
      ))}
      {view === 'routines' && step && (() => {
        const r = routines.find((x) => x.id === step.id)!;
        const last = step.i >= r.steps.length - 1;
        return (
          <Card>
            <H>{r.emoji} {r.title}</H>
            <P soft>Step {step.i + 1} of {r.steps.length}</P>
            <H>{r.steps[step.i]}</H>
            <P soft>{r.tip}</P>
            <Btn
              label={last ? 'All done! 🎉' : 'Next step ›'}
              onPress={() => {
                if (!last) return setStep({ ...step, i: step.i + 1 });
                updateProgress((p) => ({ ...p, routinesDone: { ...p.routinesDone, [r.id]: (p.routinesDone[r.id] ?? 0) + 1 } }), { room: 'life', metric: 'routine', skill: r.id });
                setStep(null);
                if (!award('clean-hands')) cheer();
              }}
            />
          </Card>
        );
      })()}

      {view === 'feelings' && (
        <>
          <P>How are you feeling right now?</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {feelings.map((f) => (
              <Btn key={f.id} label={`${f.emoji} ${f.label}`} kind={feeling === f.id ? 'primary' : 'ghost'} onPress={() => setFeeling(f.id)} />
            ))}
          </View>
          {feeling && (
            <GuideSays text={`${feelings.find((f) => f.id === feeling)!.body} It's okay to feel ${feelings.find((f) => f.id === feeling)!.label.toLowerCase()}. All feelings are okay. Want to try a calm-down tool?`} mood="caring" />
          )}
          {calmTools.map((t) => (
            <Card key={t.id}>
              <H>{t.emoji} {t.title}</H>
              {t.steps.map((s) => <P key={s}>• {s}</P>)}
              <Btn label="🌸 I tried it!" kind="soft" onPress={() => { if (!award('calm-breath')) cheer(); }} />
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
