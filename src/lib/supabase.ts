/**
 * Supabase client, configured only from environment variables. When they are
 * missing the app runs in mock mode: no accounts, everything stays on the device.
 *
 * Only the public anon key belongs in the app. The AI key lives in the Edge
 * Function's secrets and never ships in the bundle.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
const forceMock = process.env.EXPO_PUBLIC_FORCE_MOCK_AI === '1';

export const isCloudConfigured = Boolean(url && anonKey) && !forceMock;

export const supabase: SupabaseClient | null = isCloudConfigured
  ? createClient(url, anonKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export async function hasParentSession(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}
