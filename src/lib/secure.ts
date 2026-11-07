/**
 * Device-only secure storage for the parent PIN hash and the family info used
 * by the "know my info" game. Uses the OS keychain/keystore through
 * expo-secure-store. On web (development preview only) it falls back to
 * localStorage, which is NOT secure; ship the real app on iOS/Android.
 *
 * Nothing stored here is ever sent to Supabase or the AI.
 */
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const isWeb = Platform.OS === 'web';

async function getItem(key: string): Promise<string | null> {
  if (isWeb) {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string): Promise<void> {
  if (isWeb) {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      /* private mode: keep going without persistence */
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string): Promise<void> {
  if (isWeb) {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      /* ignore */
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

const PIN_KEY = 'bloomly_parent_pin';
const FAMILY_KEY = 'bloomly_family_info';

async function hashPin(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function setPin(pin: string): Promise<void> {
  const salt = Crypto.randomUUID();
  await setItem(PIN_KEY, JSON.stringify({ salt, hash: await hashPin(pin, salt) }));
}

export async function hasPin(): Promise<boolean> {
  return (await getItem(PIN_KEY)) !== null;
}

export async function checkPin(pin: string): Promise<boolean> {
  const raw = await getItem(PIN_KEY);
  if (!raw) return false;
  const { salt, hash } = JSON.parse(raw) as { salt: string; hash: string };
  return (await hashPin(pin, salt)) === hash;
}

export interface FamilyInfo {
  /** Digits only, e.g. "5551234567". */
  phone: string;
  /** e.g. "12 Oak Street". */
  street: string;
  city: string;
}

export async function getFamilyInfo(): Promise<FamilyInfo | null> {
  const raw = await getItem(FAMILY_KEY);
  return raw ? (JSON.parse(raw) as FamilyInfo) : null;
}

export async function setFamilyInfo(info: FamilyInfo | null): Promise<void> {
  if (!info) return deleteItem(FAMILY_KEY);
  await setItem(FAMILY_KEY, JSON.stringify(info));
}

export async function wipeSecure(): Promise<void> {
  await deleteItem(PIN_KEY);
  await deleteItem(FAMILY_KEY);
}
