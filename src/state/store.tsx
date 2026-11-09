/**
 * App state, persisted on the device with AsyncStorage. When a parent cloud
 * account is signed in, progress summaries and flagged moments are also
 * synced to Supabase (see `lib/sync.ts`); nothing else leaves the device.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { syncFlag, syncProgressEvent } from '../lib/sync';
import { setVoiceStyle, setYoungerVoice } from '../lib/voice';
import { redact } from '../safety/inputFilter';
import type { RedirectCategory, Room } from '../safety/types';
import { initialState, todayKey, type AppState, type FlaggedMoment, type Progress } from './types';

const KEY = 'bloomly:state:v1';

interface Store {
  ready: boolean;
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  updateProgress: (fn: (p: Progress) => Progress, event?: { room: Room; metric: string; value?: number; skill?: string }) => void;
  addFlag: (room: Room, category: RedirectCategory, text: string) => void;
  addUsageSeconds: (n: number) => void;
  minutesLeft: () => number | null;
  resetAll: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

function rollDay(s: AppState): AppState {
  const day = todayKey();
  return s.usage.day === day ? s : { ...s, usage: { day, seconds: 0, bonusMinutes: 0 } };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Partial<AppState>;
          const base = initialState();
          setState(
            rollDay({
              ...base,
              ...saved,
              settings: { ...base.settings, ...saved.settings },
              progress: { ...base.progress, ...saved.progress },
              consent: { ...base.consent, ...saved.consent },
              usage: { ...base.usage, ...saved.usage },
            } as AppState),
          );
        }
      } catch {
        /* start fresh if storage is unreadable */
      }
      loaded.current = true;
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    setVoiceStyle(state.settings.voiceStyle, state.settings.voiceId ?? null, state.settings.studioVoiceOn === false ? null : (state.settings.studioVoiceId ?? 'auto'), state.settings.humanVoice ?? null);
  }, [state.settings.voiceStyle, state.settings.voiceId, state.settings.studioVoiceOn, state.settings.studioVoiceId, state.settings.humanVoice]);

  useEffect(() => {
    setYoungerVoice(state.settings.youngerVoice ?? 0);
  }, [state.settings.youngerVoice]);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  const update = useCallback((fn: (s: AppState) => AppState) => setState((s) => fn(rollDay(s))), []);

  const updateProgress: Store['updateProgress'] = useCallback((fn, event) => {
    setState((s) => {
      const day = todayKey();
      const p = fn(s.progress);
      const practiceDays = p.practiceDays.includes(day) ? p.practiceDays : [...p.practiceDays, day].slice(-60);
      return { ...s, progress: { ...p, practiceDays } };
    });
    if (event) syncProgressEvent(event).catch(() => {});
  }, []);

  const addFlag = useCallback((room: Room, category: RedirectCategory, text: string) => {
    const flag: FlaggedMoment = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: new Date().toISOString(),
      room,
      category,
      // Personal info is never kept, even redacted.
      snippet: category === 'personal_info' ? '(private details removed)' : redact(text).slice(0, 80),
    };
    setState((s) => (s.settings.notifyOnRedirect ? { ...s, flags: [flag, ...s.flags].slice(0, 200) } : s));
    syncFlag(flag).catch(() => {});
  }, []);

  const addUsageSeconds = useCallback((n: number) => {
    setState((s) => {
      const r = rollDay(s);
      return { ...r, usage: { ...r.usage, seconds: r.usage.seconds + n } };
    });
  }, []);

  const minutesLeft = useCallback(() => {
    const s = rollDay(state);
    if (!s.settings.dailyMinutes) return null;
    return s.settings.dailyMinutes + s.usage.bonusMinutes - s.usage.seconds / 60;
  }, [state]);

  const resetAll = useCallback(async () => {
    await AsyncStorage.removeItem(KEY);
    setState(initialState());
  }, []);

  const value = useMemo(
    () => ({ ready, state, update, updateProgress, addFlag, addUsageSeconds, minutesLeft, resetAll }),
    [ready, state, update, updateProgress, addFlag, addUsageSeconds, minutesLeft, resetAll],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}

/** Profile with a safe default so rooms can render before onboarding completes. */
export function useBand() {
  const { state } = useStore();
  return state.profile?.band ?? '4-7';
}
