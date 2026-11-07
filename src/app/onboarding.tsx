/**
 * First run, for the parent: grown-up check -> privacy notice and consent
 * (optionally with a cloud parent account) -> parent PIN -> child profile.
 *
 * TODO(legal-review): COPPA requires *verifiable* parental consent before
 * collecting personal information from children under 13. The device-only
 * mode keeps data on the device; the cloud mode uses an email account. A
 * lawyer must confirm which verifiable consent method (e.g. card check,
 * signed form, ID check, video call) is required before launch.
 */
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BloomFace } from '../character/BloomFace';
import { guide } from '../character/persona';
import { AdultCheck, PinPad } from '../components/parentGate';
import { Btn, Card, H, P, Screen, Toggle } from '../components/ui';
import { PRIVACY_NOTICE } from '../content/privacyNotice';
import { setPin } from '../lib/secure';
import { isCloudConfigured } from '../lib/supabase';
import { linkChild, signInParent, signUpParent } from '../lib/sync';
import { AGE_BANDS } from '../safety/ageBands';
import type { AgeBand } from '../safety/types';
import { useStore } from '../state/store';
import { NOTICE_VERSION } from '../state/types';
import { colors, font, radius, fonts } from '../theme';

type Step = 'welcome' | 'adult' | 'consent' | 'pin' | 'child';

export default function Onboarding() {
  const { update } = useStore();
  const [step, setStep] = useState<Step>('welcome');
  const [agreed, setAgreed] = useState(false);
  const [useCloud, setUseCloud] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cloudMsg, setCloudMsg] = useState('');
  const [firstPin, setFirstPin] = useState<string | null>(null);
  const [pinError, setPinError] = useState('');
  const [nickname, setNickname] = useState('');
  const [band, setBand] = useState<AgeBand>('4-7');
  const [busy, setBusy] = useState(false);

  async function giveConsent() {
    setCloudMsg('');
    if (useCloud) {
      setBusy(true);
      try {
        try {
          await signUpParent(email.trim(), password);
        } catch {
          await signInParent(email.trim(), password);
        }
      } catch (e) {
        setBusy(false);
        setCloudMsg(`Could not create or sign in to the account: ${(e as Error).message}`);
        return;
      }
      setBusy(false);
    }
    setStep('pin');
  }

  async function finish() {
    const clean = nickname.replace(/[^\p{L} '-]/gu, '').trim().slice(0, 20);
    update((s) => ({
      ...s,
      profile: { nickname: clean, band },
      consent: {
        granted: true,
        grantedAt: new Date().toISOString(),
        noticeVersion: NOTICE_VERSION,
        method: useCloud ? 'cloud_account' : 'device_parent_gate',
      },
    }));
    if (useCloud) await linkChild(clean, band, NOTICE_VERSION).catch(() => {});
    router.replace('/');
  }

  return (
    <Screen>
      <View style={{ alignItems: 'center' }}>
        <BloomFace size={96} mood={step === 'welcome' ? 'happy' : 'calm'} />
      </View>

      {step === 'welcome' && (
        <Card>
          <H>Welcome to Bloomly Kids</H>
          <P>Please hand the device to a parent or guardian to set things up. It takes about two minutes.</P>
          <Btn label="I’m a grown-up" onPress={() => setStep('adult')} />
        </Card>
      )}

      {step === 'adult' && (
        <Card>
          <H>Grown-up check</H>
          <AdultCheck onPass={() => setStep('consent')} />
        </Card>
      )}

      {step === 'consent' && (
        <Card>
          <H>Privacy and your consent</H>
          <P soft>Draft notice, version {PRIVACY_NOTICE.version}</P>
          <Section title="What we keep" items={PRIVACY_NOTICE.collect} />
          <Section title="What we never do" items={PRIVACY_NOTICE.notCollected} />
          <Section title="Safety" items={PRIVACY_NOTICE.safety} />
          <Section title="Your choices" items={PRIVACY_NOTICE.rights} />

          {isCloudConfigured ? (
            <View style={{ gap: 8 }}>
              <Toggle
                on={useCloud}
                onPress={() => setUseCloud(!useCloud)}
                label="Create a parent account (syncs progress summaries and uses the cloud AI)"
              />
              {useCloud && (
                <>
                  <TextInput placeholder="Parent email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} style={st.input} />
                  <TextInput placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} style={st.input} />
                </>
              )}
            </View>
          ) : (
            <P soft>
              Practice mode: no cloud is configured, so {guide.name} uses a built-in mock AI and nothing leaves this device.
            </P>
          )}

          <Toggle on={agreed} onPress={() => setAgreed(!agreed)} label="I am this child’s parent or legal guardian, I have read the notice, and I give consent." />
          {cloudMsg ? <Text style={{ color: colors.danger }}>{cloudMsg}</Text> : null}
          <Btn
            label={busy ? 'Please wait…' : 'Give consent'}
            disabled={!agreed || busy || (useCloud && (!email.includes('@') || password.length < 8))}
            onPress={giveConsent}
          />
        </Card>
      )}

      {step === 'pin' && (
        <Card>
          <H>Create a grown-up PIN</H>
          <P soft>The PIN opens the Grown-ups area (time limits, topics, progress, gallery sharing). Keep it secret from your child.</P>
          {firstPin === null ? (
            <PinPad key="first" title="Choose a 4-digit PIN" onSubmit={(p) => setFirstPin(p)} />
          ) : (
            <PinPad
              key="again"
              title="Type it again"
              error={pinError}
              onSubmit={async (p) => {
                if (p !== firstPin) {
                  setPinError('Those PINs did not match. Start again.');
                  setFirstPin(null);
                  return;
                }
                await setPin(p);
                setStep('child');
              }}
            />
          )}
        </Card>
      )}

      {step === 'child' && (
        <Card>
          <H>About your child</H>
          <P soft>Just a nickname (optional) and an age band. We never ask for a birthday or full name.</P>
          <TextInput placeholder="Nickname (optional)" value={nickname} onChangeText={setNickname} maxLength={20} style={st.input} />
          <View style={{ gap: 8 }}>
            {(Object.keys(AGE_BANDS) as AgeBand[]).map((b) => (
              <Toggle key={b} on={band === b} onPress={() => setBand(b)} label={AGE_BANDS[b].label} />
            ))}
          </View>
          <Btn label="Start exploring" onPress={finish} big />
        </Card>
      )}
    </Screen>
  );
}

function Section({ title, items }: { title: string; items: string[] }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontFamily: fonts.heavy, fontSize: font.body, color: colors.ink }}>{title}</Text>
      {items.map((i) => (
        <Text key={i} style={{ fontSize: font.small, lineHeight: 22, color: colors.ink }}>
          • {i}
        </Text>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  input: { backgroundColor: '#fff', borderWidth: 2, borderColor: colors.line, borderRadius: radius, padding: 12, fontSize: font.body },
});
