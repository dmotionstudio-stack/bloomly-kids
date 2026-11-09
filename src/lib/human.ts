/**
 * One entry point for the human-sounding voice. In a browser it uses the Kokoro
 * web engine (kokoroWeb.ts); in an iOS or Android development build it uses the
 * on-device engine (kokoroNative.native.ts). Anywhere else (such as Expo Go)
 * `humanSupported` is false and the device voice is used.
 */
import * as native from './kokoroNative';
import * as web from './kokoroWeb';

export const humanSupported = web.kokoroSupported || native.nativeSupported;
export const humanOnWeb = web.kokoroSupported;

export const humanReady = (): boolean => (web.kokoroSupported ? web.kokoroReady() : native.nativeReady());

export async function loadHuman(): Promise<void> {
  if (web.kokoroSupported) await web.loadKokoro();
  else await native.loadNative();
}

export async function retryHuman(): Promise<void> {
  if (web.kokoroSupported) await web.retryKokoro();
  else await native.retryNative();
}

export function stopHuman(): void {
  web.stopKokoro();
  native.stopNative();
}

export function speakHuman(
  text: string,
  voice: string,
  speed: number,
  onDone: (() => void) | undefined,
  pitch: number,
  onBoundary?: (charIndex: number) => void,
): Promise<void> {
  return web.kokoroSupported ? web.speakKokoro(text, voice, speed, onDone, pitch) : native.speakNative(text, voice, speed, onDone, pitch, onBoundary);
}

/** The status of whichever engine applies (a constant per platform, so hook order never changes). */
export const useHumanStatus = web.kokoroSupported ? web.useKokoroStatus : native.useNativeStatus;
