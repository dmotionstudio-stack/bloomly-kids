import { Baloo2_500Medium, Baloo2_700Bold, Baloo2_800ExtraBold, useFonts } from '@expo-google-fonts/baloo-2';
import { router, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef } from 'react';
import { AppState as RNAppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CelebrateProvider } from '../components/Celebrate';
import { StoreProvider, useStore } from '../state/store';
import { colors } from '../theme';

const TICK_SECONDS = 15;
const UNTIMED = ['/parent', '/onboarding', '/resting'];

/** Counts kid screen time per local day and sends the child to the resting screen at the limit. */
function ScreenTimeGuard() {
  const { ready, state, addUsageSeconds, minutesLeft } = useStore();
  const path = usePathname();
  const active = useRef(true);

  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (s) => (active.current = s === 'active'));
    return () => sub.remove();
  }, []);

  const timed = ready && state.consent.granted && !UNTIMED.some((p) => path.startsWith(p));

  useEffect(() => {
    if (!timed) return;
    const id = setInterval(() => {
      if (active.current) addUsageSeconds(TICK_SECONDS);
    }, TICK_SECONDS * 1000);
    return () => clearInterval(id);
  }, [timed, addUsageSeconds]);

  useEffect(() => {
    if (!timed) return;
    const left = minutesLeft();
    if (left !== null && left <= 0) router.replace('/resting');
  }, [timed, minutesLeft, state.usage.seconds]);

  return null;
}

export default function RootLayout() {
  // Text shows in the system font for a moment until the rounded font arrives.
  useFonts({ Baloo2_500Medium, Baloo2_700Bold, Baloo2_800ExtraBold });
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="dark" />
        <ScreenTimeGuard />
        <CelebrateProvider>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
        </CelebrateProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
