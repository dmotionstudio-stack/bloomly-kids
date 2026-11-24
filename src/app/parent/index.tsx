/**
 * Grown-ups area, behind the parent PIN: time limits, allowed and blocked
 * topics, progress reports, flagged moments, gallery sharing (parents only),
 * family info for the "know my info" game, privacy and deletion.
 */
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Share, Text, TextInput, View, StyleSheet } from 'react-native';
import { aiModeLabel } from '../../ai/client';
import { CANVAS, DrawingThumb } from '../../components/DrawingCanvas';
import { PinPad } from '../../components/parentGate';
import { Btn, Card, Chip, H, P, Screen, styles, Toggle } from '../../components/ui';
import { PRIVACY_NOTICE } from '../../content/privacyNotice';
import { TOPICS, scenarios } from '../../content/library';
import { MATH_LABEL, READING_LABEL, READING_SKILLS } from '../../content/skillLabels';
import { topMistake } from '../../lib/adaptive';
import { CONCEPT_LABELS, type ConceptKey } from '../../lib/homeworkCoach';
import { reasonLabel, type MistakeReason } from '../../lib/mistakeLabels';
import { troubleList } from '../../lib/reading';
import { checkPin, getFamilyInfo, setFamilyInfo, wipeSecure } from '../../lib/secure';
import { isCloudConfigured, hasParentSession } from '../../lib/supabase';
import { deleteCloudData, signInParent, signOutParent } from '../../lib/sync';
import { VoicePicker } from '../../components/VoicePicker';
import { AGE_BANDS } from '../../safety/ageBands';
import type { AgeBand, HelplineRegion } from '../../safety/types';
import { useStore } from '../../state/store';
import type { GalleryItem } from '../../state/types';
import { colors, font, radius, roomInfo, fonts } from '../../theme';

type Tab = 'time' | 'topics' | 'progress' | 'flags' | 'gallery' | 'family' | 'settings' | 'privacy';
const TABS: { id: Tab; label: string }[] = [
  { id: 'time', label: '⏰ Time' },
  { id: 'topics', label: '🧭 Topics' },
  { id: 'progress', label: '📈 Progress' },
  { id: 'flags', label: '🚩 Flagged' },
  { id: 'gallery', label: '🖼️ Gallery' },
  { id: 'family', label: '🏠 Family info' },
  { id: 'settings', label: '⚙️ Settings' },
  { id: 'privacy', label: '🔐 Privacy' },
];

export default function ParentArea() {
  const [unlocked, setUnlocked] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('time');

  if (!unlocked) {
    return (
      <Screen title="Grown-ups" emoji="🔒">
        <Card>
          <H>Parent PIN</H>
          <PinPad
            title="Enter your 4-digit PIN"
            error={error}
            onSubmit={async (p) => {
              if (await checkPin(p)) setUnlocked(true);
              else setError('That PIN is not right.');
            }}
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title="Grown-ups" emoji="🔓">
      <View style={styles.row}>
        {TABS.map((t) => (
          <Chip key={t.id} label={t.label} selected={tab === t.id} onPress={() => setTab(t.id)} />
        ))}
      </View>
      {tab === 'time' && <TimeTab />}
      {tab === 'topics' && <TopicsTab />}
      {tab === 'progress' && <ProgressTab />}
      {tab === 'flags' && <FlagsTab />}
      {tab === 'gallery' && <GalleryTab />}
      {tab === 'family' && <FamilyTab />}
      {tab === 'settings' && <SettingsTab />}
      {tab === 'privacy' && <PrivacyTab />}
    </Screen>
  );
}

function TimeTab() {
  const { state, update, minutesLeft } = useStore();
  const left = minutesLeft();
  const used = Math.round(state.usage.seconds / 60);
  return (
    <Card>
      <H>Daily time limit</H>
      <P soft>Counted per local day while your child is in the rooms. The Grown-ups area does not count.</P>
      <View style={styles.row}>
        {[15, 30, 45, 60, 90, 0].map((m) => (
          <Chip
            key={m}
            label={m ? `${m} min` : 'No limit'}
            selected={state.settings.dailyMinutes === m}
            onPress={() => update((s) => ({ ...s, settings: { ...s.settings, dailyMinutes: m } }))}
          />
        ))}
      </View>
      <P>Used today: {used} min{left !== null ? ` · left: ${Math.max(0, Math.ceil(left))} min` : ''}</P>
      {state.usage.bonusMinutes ? <P soft>Extra time added today: {state.usage.bonusMinutes} min</P> : null}
      <View style={styles.row}>
        {[10, 20].map((m) => (
          <Btn
            key={m}
            label={`+${m} min today`}
            kind="soft"
            disabled={!state.settings.dailyMinutes}
            onPress={() => update((s) => ({ ...s, usage: { ...s.usage, bonusMinutes: s.usage.bonusMinutes + m } }))}
            style={{ flexGrow: 1 }}
          />
        ))}
      </View>
    </Card>
  );
}

function TopicsTab() {
  const { state, update } = useStore();
  const [word, setWord] = useState('');
  const allowed = state.settings.allowedTopics;
  const blocked = state.settings.blockedTopics;
  const toggleTopic = (t: string) =>
    update((s) => ({
      ...s,
      settings: {
        ...s.settings,
        allowedTopics: s.settings.allowedTopics.includes(t) ? s.settings.allowedTopics.filter((x) => x !== t) : [...s.settings.allowedTopics, t],
      },
    }));
  function addBlocked() {
    const w = word.trim().toLowerCase().slice(0, 40);
    if (!w || blocked.includes(w)) return;
    update((s) => ({ ...s, settings: { ...s.settings, blockedTopics: [...s.settings.blockedTopics, w] } }));
    setWord('');
  }
  return (
    <>
      <Card>
        <H>Allowed topics</H>
        <P soft>Leave all off to allow every curated topic. Pick some to keep Ask Anything focused on them.</P>
        <View style={styles.row}>
          {TOPICS.map((t) => (
            <Chip key={t} label={t} selected={allowed.includes(t)} onPress={() => toggleTopic(t)} />
          ))}
        </View>
      </Card>
      <Card>
        <H>Blocked words and topics</H>
        <P soft>Bloom gently redirects anything containing these (whole words). Violence, adult topics and personal info are always redirected.</P>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput value={word} onChangeText={setWord} placeholder="e.g. spiders" style={st.input} onSubmitEditing={addBlocked} />
          <Btn label="Add" onPress={addBlocked} disabled={!word.trim()} />
        </View>
        <View style={styles.row}>
          {blocked.map((b) => (
            <Chip
              key={b}
              label={`${b}  ✕`}
              onPress={() => update((s) => ({ ...s, settings: { ...s.settings, blockedTopics: s.settings.blockedTopics.filter((x) => x !== b) } }))}
            />
          ))}
          {!blocked.length && <P soft>None yet.</P>}
        </View>
      </Card>
    </>
  );
}

function ProgressTab() {
  const { state } = useStore();
  const p = state.progress;
  const struggles = Object.entries(p.homework).sort((a, b) => b[1].hints - a[1].hints);
  const homeworkTrouble = Object.entries(p.homeworkConcepts ?? {})
    .filter(([key]) => key in CONCEPT_LABELS)
    .map(([key, v]) => ({ key, label: CONCEPT_LABELS[key as ConceptKey], ...v }))
    .filter((c) => c.hints + c.slips > 0)
    .sort((a, b) => b.hints + b.slips * 2 - (a.hints + a.slips * 2))
    .slice(0, 5);
  const homeworkSlips = Object.entries(p.homeworkSlips ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const topTopics = Object.entries(p.topics).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return (
    <>
      <Card>
        <H>This week at a glance</H>
        <P>📅 Practice days (last 60): {p.practiceDays.length} · ⭐ effort points: {p.effortPoints ?? 0}</P>
        <P>💭 Questions asked: {p.questionsAsked}{topTopics.length ? ` · favorite topics: ${topTopics.map(([t, n]) => `${t} (${n})`).join(', ')}` : ''}</P>
        <P>📖 Stories read: {p.storiesRead.length} · stories written together: {p.storiesWritten}</P>
        <P>🎨 Creations saved: {p.creations}</P>
        <P>🌟 Stickers earned (for effort, never speed): {Object.keys(p.stickers ?? {}).length}</P>
        <P>🛟 Safety scenarios answered safely: {p.scenariosDone.length} of {scenarios.length} · info game wins: {p.infoGameWins}</P>
        <P>🧼 Routines: {Object.entries(p.routinesDone).map(([k, n]) => `${k} ×${n}`).join(', ') || 'none yet'}</P>
      </Card>
      <Card>
        <H>{roomInfo.math.emoji} Math Gym levels</H>
        <P soft>Levels move up with steady first-try success and never drop after one bad moment. Points reward effort, never speed.</P>
        {Object.entries(p.math).length ? (
          Object.entries(p.math).map(([skill, m]) => {
            const tm = topMistake(m);
            const sk = skill as keyof typeof MATH_LABEL;
            return (
              <View key={skill} style={st.flag}>
                <Text style={{ fontFamily: fonts.heavy, color: colors.ink }}>
                  {MATH_LABEL[sk] ?? skill}: level {m!.level} · {m!.correct} of {m!.attempts} right on the first try
                </Text>
                <Text style={{ color: colors.inkSoft }}>
                  Tried again and solved: {m!.efforts ?? 0} · hints used: {m!.hintsUsed ?? 0}
                </Text>
                {tm ? <Text style={{ color: colors.ink }}>Most common slip: {reasonLabel(tm.reason)} ({tm.count}×)</Text> : null}
              </View>
            );
          })
        ) : (
          <P soft>No practice yet.</P>
        )}
      </Card>
      <Card>
        <H>{roomInfo.reading.emoji} Reading and spelling</H>
        <P soft>From the curated word lists only. We show tricky items and slips, never anything your child typed or said.</P>
        {READING_SKILLS.some((sk) => p.reading?.[sk]) ? (
          READING_SKILLS.filter((sk) => p.reading?.[sk]).map((sk) => {
            const m = p.reading![sk]!;
            const tm = topMistake(m);
            return (
              <View key={sk} style={st.flag}>
                <Text style={{ fontFamily: fonts.heavy, color: colors.ink }}>
                  {READING_LABEL[sk]}: level {m.level} · {m.correct} of {m.attempts} right on the first try
                </Text>
                <Text style={{ color: colors.inkSoft }}>
                  Tried again and solved: {m.efforts ?? 0} · hints used: {m.hintsUsed ?? 0}
                </Text>
                {tm ? <Text style={{ color: colors.ink }}>Most common slip: {reasonLabel(tm.reason)} ({tm.count}×)</Text> : null}
              </View>
            );
          })
        ) : (
          <P soft>No reading practice yet.</P>
        )}
        <P>
          ✏️ Words spelled right first try: {(p.spelledWords ?? []).length} · 👀 sight words known: {(p.sightKnown ?? []).length} · 📚 passages read: {(p.passagesRead ?? []).length}
        </P>
        {troubleList(p.readingTrouble).length ? (
          <View style={st.flag}>
            <Text style={{ fontFamily: fonts.heavy, color: colors.ink }}>Worth practising together</Text>
            {troubleList(p.readingTrouble).map((t) => (
              <Text key={t.key} style={{ color: colors.ink }}>
                • {t.label} ({t.count}×)
              </Text>
            ))}
          </View>
        ) : null}
      </Card>
      <Card>
        <H>{roomInfo.homework.emoji} Homework struggle areas</H>
        <P soft>We show where your child needed hints, never the conversation itself.</P>
        {struggles.length ? (
          struggles.map(([subj, h]) => (
            <P key={subj}>
              {subj}: {h.sessions} problems · {h.hints} hints · {h.solvedAlone} solved without hints
            </P>
          ))
        ) : (
          <P soft>No homework sessions yet.</P>
        )}
        {homeworkTrouble.length ? (
          <View style={st.flag}>
            <Text style={{ fontFamily: fonts.heavy, color: colors.ink }}>Ideas that needed the most help</Text>
            {homeworkTrouble.map((c) => (
              <Text key={c.key} style={{ color: colors.ink }}>
                • {c.label}: {c.hints} hints, {c.slips} wrong tries over {c.sessions} problems
              </Text>
            ))}
          </View>
        ) : null}
        {homeworkSlips.length ? (
          <View style={st.flag}>
            <Text style={{ fontFamily: fonts.heavy, color: colors.ink }}>Most common slips</Text>
            {homeworkSlips.map(([reason, n]) => (
              <Text key={reason} style={{ color: colors.ink }}>
                • {reasonLabel(reason as MistakeReason)} ({n}×)
              </Text>
            ))}
          </View>
        ) : null}
      </Card>
    </>
  );
}

const CATEGORY_LABEL: Record<string, string> = {
  violence: 'Violence',
  adult: 'Adult topic',
  personal_info: 'Shared or asked for personal info',
  blocked_topic: 'Your blocked topic',
};

function FlagsTab() {
  const { state, update } = useStore();
  return (
    <Card>
      <H>Flagged moments</H>
      <P soft>
        Times Bloom gently redirected your child. Private details are never stored. Conversations where a child says they are being hurt or want to hurt
        themselves are handled with a helpline and are not listed here (pending child-welfare review).
      </P>
      {!state.settings.notifyOnRedirect && <P soft>Notifications are off in Settings, so new moments are not recorded.</P>}
      {state.flags.length ? (
        state.flags.map((f) => (
          <View key={f.id} style={st.flag}>
            <Text style={{ fontFamily: fonts.heavy, color: colors.ink }}>
              {CATEGORY_LABEL[f.category] ?? f.category} · {roomInfo[f.room].title}
            </Text>
            <Text style={{ color: colors.inkSoft }}>{new Date(f.at).toLocaleString()}</Text>
            <Text style={{ color: colors.ink }}>“{f.snippet}”</Text>
          </View>
        ))
      ) : (
        <P soft>Nothing flagged. 🌿</P>
      )}
      {state.flags.length > 0 && <Btn label="Clear list" kind="ghost" onPress={() => update((s) => ({ ...s, flags: [] }))} />}
    </Card>
  );
}

function describeItem(g: GalleryItem): string {
  if (typeof g.result === 'string') return g.result;
  const r = g.result as Record<string, string>;
  return [r.name, r.home && `Lives in ${r.home}`, r.power && `Power: ${r.power}`, r.favoriteFood && `Favorite food: ${r.favoriteFood}`].filter(Boolean).join('\n');
}

function GalleryTab() {
  const { state, update } = useStore();
  return (
    <Card>
      <H>Private gallery</H>
      <P soft>Only you can share your child’s creations. Sharing sends the text of the creation through your device’s share sheet.</P>
      {!state.gallery.length && <P soft>No creations yet.</P>}
      {state.gallery.map((g) => (
        <View key={g.id} style={st.galleryItem}>
          <DrawingThumb strokes={g.strokes} size={90} canvas={CANVAS} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={{ fontFamily: fonts.heavy, color: colors.ink }}>
              {g.kind} · {new Date(g.at).toLocaleDateString()}
            </Text>
            <Text numberOfLines={4} style={{ color: colors.ink }}>
              {describeItem(g)}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label="Share" kind="soft" onPress={() => Share.share({ message: describeItem(g) }).catch(() => {})} />
              <Btn label="Delete" kind="ghost" onPress={() => update((s) => ({ ...s, gallery: s.gallery.filter((x) => x.id !== g.id) }))} />
            </View>
          </View>
        </View>
      ))}
    </Card>
  );
}

function FamilyTab() {
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [saved, setSaved] = useState('');
  useEffect(() => {
    getFamilyInfo().then((f) => {
      if (f) {
        setPhone(f.phone);
        setStreet(f.street);
        setCity(f.city);
      }
    });
  }, []);
  return (
    <Card>
      <H>Family info for the “Know my info” game</H>
      <P soft>Stored only on this device in secure storage. It is never sent to the AI, to Supabase, or anywhere else.</P>
      <TextInput value={phone} onChangeText={(t) => setPhone(t.replace(/[^\d]/g, '').slice(0, 15))} placeholder="Your phone number (digits)" keyboardType="phone-pad" style={st.input} />
      <TextInput value={street} onChangeText={setStreet} placeholder="Street address, e.g. 12 Oak Street" style={st.input} />
      <TextInput value={city} onChangeText={setCity} placeholder="Town or city" style={st.input} />
      <View style={styles.row}>
        <Btn
          label="Save"
          onPress={async () => {
            await setFamilyInfo({ phone, street: street.trim(), city: city.trim() });
            setSaved('Saved on this device.');
          }}
          style={{ flexGrow: 1 }}
        />
        <Btn
          label="Remove"
          kind="ghost"
          onPress={async () => {
            await setFamilyInfo(null);
            setPhone('');
            setStreet('');
            setCity('');
            setSaved('Removed.');
          }}
          style={{ flexGrow: 1 }}
        />
      </View>
      {saved ? <P soft>{saved}</P> : null}
    </Card>
  );
}

function SettingsTab() {
  const { state, update } = useStore();
  const set = (patch: Partial<typeof state.settings>) => update((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    hasParentSession().then(setSignedIn);
  }, []);
  return (
    <>
      <Card>
        <H>Child</H>
        <TextInput
          value={state.profile?.nickname ?? ''}
          onChangeText={(t) => update((s) => ({ ...s, profile: { band: s.profile?.band ?? '4-7', nickname: t.replace(/[^\p{L} '-]/gu, '').slice(0, 20) } }))}
          placeholder="Nickname (optional)"
          style={st.input}
        />
        {(Object.keys(AGE_BANDS) as AgeBand[]).map((b) => (
          <Toggle
            key={b}
            on={state.profile?.band === b}
            label={AGE_BANDS[b].label}
            onPress={() => update((s) => ({ ...s, profile: { nickname: s.profile?.nickname ?? '', band: b } }))}
          />
        ))}
      </Card>
      <Card>
        <H>Safety and voice</H>
        <Toggle on={state.settings.notifyOnRedirect} onPress={() => set({ notifyOnRedirect: !state.settings.notifyOnRedirect })} label="Record redirected topics as flagged moments" />
        <Toggle on={state.settings.voiceOn} onPress={() => set({ voiceOn: !state.settings.voiceOn })} label="Bloom reads answers aloud" />
        <P>Bloom’s voice</P>
        <VoicePicker
          style={state.settings.voiceStyle}
          voiceId={state.settings.voiceId ?? null}
          band={state.profile?.band ?? '4-7'}
          onChange={(voiceStyle, voiceId) => set({ voiceStyle, voiceId })}
          studioOn={state.settings.studioVoiceOn !== false}
          studioVoiceId={state.settings.studioVoiceId ?? null}
          onStudioChange={(studioVoiceOn, studioVoiceId) => set({ studioVoiceOn, studioVoiceId })}
          humanVoice={state.settings.humanVoice ?? null}
          onHumanChange={(humanVoice) => set({ humanVoice })}
          youngerVoice={state.settings.youngerVoice ?? 0}
          onYoungerChange={(youngerVoice) => set({ youngerVoice })}
        />
        <P>Helpline region</P>
        <View style={styles.row}>
          {(['US', 'CA', 'UK', 'AU', 'OTHER'] as HelplineRegion[]).map((r) => (
            <Chip key={r} label={r} selected={state.settings.helplineRegion === r} onPress={() => set({ helplineRegion: r })} />
          ))}
        </View>
      </Card>
      <Card>
        <H>AI and cloud</H>
        <P soft>{aiModeLabel()}</P>
        {isCloudConfigured ? (
          signedIn ? (
            <Btn label="Sign out of parent account" kind="ghost" onPress={async () => { await signOutParent(); setSignedIn(false); }} />
          ) : (
            <>
              <TextInput value={email} onChangeText={setEmail} placeholder="Parent email" autoCapitalize="none" style={st.input} />
              <TextInput value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry style={st.input} />
              <Btn
                label="Sign in"
                onPress={async () => {
                  try {
                    await signInParent(email.trim(), password);
                    setSignedIn(true);
                    setMsg('');
                  } catch (e) {
                    setMsg((e as Error).message);
                  }
                }}
              />
              {msg ? <P soft>{msg}</P> : null}
            </>
          )
        ) : (
          <P soft>No Supabase project is configured, so everything stays on this device.</P>
        )}
      </Card>
    </>
  );
}

function PrivacyTab() {
  const { state, update, resetAll } = useStore();
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState('');
  async function deleteEverything() {
    try {
      await deleteCloudData();
    } catch (e) {
      setMsg(`Could not delete cloud data: ${(e as Error).message}. Local data was kept; try again.`);
      return;
    }
    await wipeSecure();
    await resetAll();
    router.replace('/onboarding');
  }
  return (
    <>
      <Card>
        <H>Consent</H>
        <P>
          Given {state.consent.grantedAt ? new Date(state.consent.grantedAt).toLocaleString() : '—'} · notice {state.consent.noticeVersion} · method{' '}
          {state.consent.method ?? '—'}
        </P>
        <Btn
          label="Withdraw consent"
          kind="ghost"
          onPress={() => {
            update((s) => ({ ...s, consent: { ...s.consent, granted: false } }));
            router.replace('/onboarding');
          }}
        />
      </Card>
      <Card>
        <H>What we keep</H>
        {[...PRIVACY_NOTICE.collect, ...PRIVACY_NOTICE.notCollected].map((l) => (
          <Text key={l} style={{ fontSize: font.small, color: colors.ink, lineHeight: 21 }}>
            • {l}
          </Text>
        ))}
      </Card>
      <Card style={{ borderColor: colors.danger }}>
        <H>Delete all data</H>
        <P soft>Removes progress, flagged moments, the gallery, family info, the PIN, and (if signed in) every cloud record and the parent account.</P>
        {!confirm ? (
          <Btn label="Delete all data…" kind="danger" onPress={() => setConfirm(true)} />
        ) : (
          <View style={styles.row}>
            <Btn label="Yes, delete everything" kind="danger" onPress={deleteEverything} style={{ flexGrow: 1 }} />
            <Btn label="Cancel" kind="ghost" onPress={() => setConfirm(false)} style={{ flexGrow: 1 }} />
          </View>
        )}
        {msg ? <P soft>{msg}</P> : null}
      </Card>
    </>
  );
}

const st = StyleSheet.create({
  input: { flex: 1, backgroundColor: '#fff', borderWidth: 2, borderColor: colors.line, borderRadius: radius, padding: 12, fontSize: font.body },
  flag: { borderTopWidth: 1, borderColor: colors.line, paddingTop: 8, gap: 2 },
  galleryItem: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', borderTopWidth: 1, borderColor: colors.line, paddingTop: 10 },
});
