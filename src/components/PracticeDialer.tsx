/**
 * PRACTICE emergency dialer. It is a drawing of a phone: it has no way to
 * place a call. This file must never import Linking, expo-linking, any
 * telephony module, or build a "tel:" URL. A unit test enforces that
 * (src/components/__tests__/safetyBoundaries.test.ts).
 */
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, fonts } from '../theme';
import { Btn, Card, GuideSays, P } from './ui';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

type Stage = 'dial' | 'wrong' | 'ask' | 'where' | 'stay' | 'done';

const EMERGENCIES = ['Someone is hurt and won’t wake up', 'There is a fire', 'Someone is breaking in'];

export function PracticeDialer({ emergencyNumber, onComplete }: { emergencyNumber: string; onComplete?: () => void }) {
  const [digits, setDigits] = useState('');
  const [stage, setStage] = useState<Stage>('dial');
  const target = emergencyNumber.replace(/\D/g, '');

  function pretendCall() {
    setStage(digits === target ? 'ask' : 'wrong');
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={s.banner} accessibilityRole="header">
        <Text style={s.bannerText}>🎭 PRACTICE PHONE · pretend only · it cannot call anyone</Text>
      </View>

      {stage === 'dial' && (
        <Card style={s.phone}>
          <P>Practice calling for help. Dial {emergencyNumber.split('').join('-')}, then press the green button.</P>
          <Text style={s.display} accessibilityLabel={`Dialed ${digits || 'nothing yet'}`}>
            {digits || ' '}
          </Text>
          <View style={s.pad}>
            {KEYS.map((k) => (
              <Pressable key={k} accessibilityRole="button" accessibilityLabel={k} onPress={() => setDigits((d) => (d + k).slice(0, 12))} style={s.key}>
                <Text style={s.keyText}>{k}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn label="⌫" kind="ghost" onPress={() => setDigits((d) => d.slice(0, -1))} style={{ flex: 1 }} accessibilityLabel="Delete" />
            <Btn label="📞 Pretend call" onPress={pretendCall} disabled={!digits} style={{ flex: 2 }} />
          </View>
        </Card>
      )}

      {stage === 'wrong' && (
        <Card>
          <GuideSays text={`Good practice! In a real emergency the number is ${emergencyNumber}. Let's try again.`} mood="caring" />
          <Btn label="Try again" onPress={() => { setDigits(''); setStage('dial'); }} />
        </Card>
      )}

      {stage === 'ask' && (
        <Card>
          <Operator text={`${emergencyNumber}, what is your emergency?`} />
          <P soft>Pick what you would say:</P>
          {EMERGENCIES.map((e) => (
            <Btn key={e} label={e} kind="soft" onPress={() => setStage('where')} />
          ))}
        </Card>
      )}

      {stage === 'where' && (
        <Card>
          <Operator text="Okay. Where are you? What is your address?" />
          <P>Say your address out loud, nice and clear. (This practice phone does not listen or record.)</P>
          <P soft>Don’t know it yet? Play the “Know my info” game!</P>
          <Btn label="I said it!" onPress={() => setStage('stay')} />
        </Card>
      )}

      {stage === 'stay' && (
        <Card>
          <Operator text="Thank you. Help is on the way. Stay on the line and stay safe." />
          <P>In a real call you would stay on the phone until the helper says it’s okay to hang up.</P>
          <Btn label="Hang up the practice phone" onPress={() => { setStage('done'); onComplete?.(); }} />
        </Card>
      )}

      {stage === 'done' && (
        <Card>
          <GuideSays text={`You did it! Remember: only call ${emergencyNumber} for a real emergency, when someone is hurt, there is a fire, or you are in danger. Never as a joke.`} mood="proud" />
          <Btn label="Practice again" kind="soft" onPress={() => { setDigits(''); setStage('dial'); }} />
        </Card>
      )}
    </View>
  );
}

function Operator({ text }: { text: string }) {
  return (
    <View style={s.operator}>
      <Text style={{ fontSize: 30 }}>🎧</Text>
      <Text style={s.operatorText}>
        <Text style={{ fontFamily: fonts.heavy }}>Pretend helper: </Text>
        {text}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  banner: { backgroundColor: '#FFE14D', borderRadius: radius, padding: 10, borderWidth: 3, borderColor: '#2B2B2B', borderStyle: 'dashed' },
  bannerText: { fontFamily: fonts.heavy, fontSize: font.small, color: '#2B2B2B', textAlign: 'center' },
  phone: { backgroundColor: '#F4F4F8' },
  display: { fontSize: 36, fontFamily: fonts.heavy, textAlign: 'center', letterSpacing: 6, color: colors.ink, minHeight: 46 },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  key: { width: '28%', aspectRatio: 1.6, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.line },
  keyText: { fontSize: 28, fontFamily: fonts.heavy, color: colors.ink },
  operator: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#EEF1FF', borderRadius: radius, padding: 12 },
  operatorText: { flex: 1, fontSize: font.body, color: colors.night, lineHeight: 24 },
});
