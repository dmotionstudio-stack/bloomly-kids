/**
 * Optional cloud sync for parent accounts. Only summaries leave the device:
 * progress events (room, skill, metric, number) and flagged moments (room,
 * category, redacted snippet). Never chat transcripts, drawings, family info
 * or disclosures. In mock mode every function here is a no-op.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FlaggedMoment } from '../state/types';
import type { AgeBand, Room } from '../safety/types';
import { supabase } from './supabase';

const CHILD_KEY = 'bloomly:cloudChildId';

async function childId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  return AsyncStorage.getItem(CHILD_KEY);
}

export async function signUpParent(email: string, password: string) {
  if (!supabase) throw new Error('Cloud is not configured');
  const { error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
}

export async function signInParent(email: string, password: string) {
  if (!supabase) throw new Error('Cloud is not configured');
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signOutParent() {
  await supabase?.auth.signOut();
  await AsyncStorage.removeItem(CHILD_KEY);
}

/** Record consent and create (or reuse) the child row for this device. */
export async function linkChild(nickname: string, band: AgeBand, noticeVersion: string): Promise<void> {
  if (!supabase) return;
  const { data: session } = await supabase.auth.getSession();
  const uid = session.session?.user.id;
  if (!uid) return;
  await supabase.from('consents').insert({ parent_id: uid, notice_version: noticeVersion, method: 'email_account' });
  const existing = await AsyncStorage.getItem(CHILD_KEY);
  if (existing) {
    await supabase.from('children').update({ nickname, age_band: band }).eq('id', existing);
    return;
  }
  const { data, error } = await supabase
    .from('children')
    .insert({ parent_id: uid, nickname, age_band: band })
    .select('id')
    .single();
  if (!error && data) await AsyncStorage.setItem(CHILD_KEY, data.id as string);
}

export async function syncProgressEvent(e: { room: Room; metric: string; value?: number; skill?: string }) {
  const id = await childId();
  if (!supabase || !id) return;
  await supabase.from('progress_events').insert({
    child_id: id,
    room: e.room,
    skill: e.skill ?? null,
    metric: e.metric,
    value: e.value ?? 1,
  });
}

export async function syncFlag(f: FlaggedMoment) {
  const id = await childId();
  if (!supabase || !id) return;
  await supabase.from('flagged_moments').insert({
    child_id: id,
    room: f.room,
    category: f.category,
    snippet: f.snippet,
  });
}

/** Delete-on-request: removes every cloud row and the parent account itself. */
export async function deleteCloudData(): Promise<void> {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return;
  const { error } = await supabase.functions.invoke('delete-account', { body: {} });
  if (error) throw error;
  await signOutParent();
}
