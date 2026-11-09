/**
 * Web and test stub for the phone voice engine. On iOS and Android, Metro uses
 * kokoroNative.native.ts instead, which runs Kokoro on the device with
 * react-native-executorch. The two files must export the same names.
 */
import type { KokoroStatus } from './kokoroWeb';

export const nativeSupported = false;
export const nativeReady = () => false;

export function loadNative(): Promise<void> {
  return Promise.reject(new Error('The phone voice engine is only available in an iOS or Android development build'));
}

export function retryNative(): Promise<void> {
  return loadNative();
}

export function stopNative(): void {}

export async function speakNative(
  _text: string,
  _voice: string,
  _speed?: number,
  _onDone?: () => void,
  _pitch?: number,
  _onBoundary?: (charIndex: number) => void,
): Promise<void> {
  throw new Error('The phone voice engine is only available in an iOS or Android development build');
}

export function useNativeStatus(): KokoroStatus & { stalled: boolean } {
  return { state: 'idle', progress: 0, message: '', phase: 'download', updatedAt: 0, stalled: false };
}
