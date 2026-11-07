/**
 * Plays Bloom's studio voice (Azure, through the `speak` Edge Function).
 * Used only when a Supabase project is configured and a parent is signed in;
 * otherwise, and whenever a request fails, the app falls back to the device
 * voice in voice.ts. Only Bloom's reply text is sent, never the child's words.
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { hasParentSession, supabase } from './supabase';

let player: AudioPlayer | null = null;
let sub: { remove: () => void } | null = null;
let token = 0;

export async function cloudVoiceAvailable(): Promise<boolean> {
  return Boolean(supabase) && (await hasParentSession());
}

export function stopCloudVoice(): void {
  token++;
  sub?.remove();
  sub = null;
  try {
    player?.pause();
    player?.remove();
  } catch {
    /* already released */
  }
  player = null;
}

function bytesFromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Fetch the audio. Throws when the service is unavailable so the caller can fall back. */
export async function fetchStudioAudio(text: string, voice: string, rate: number): Promise<string> {
  if (!supabase) throw new Error('cloud not configured');
  const { data, error } = await supabase.functions.invoke<{ audioBase64?: string }>('speak', { body: { text, voice, rate } });
  if (error || !data?.audioBase64) throw error ?? new Error('no audio');
  if (Platform.OS === 'web') return `data:audio/mpeg;base64,${data.audioBase64}`;
  const file = new File(Paths.cache, `bloom-${Date.now()}.mp3`);
  await file.write(bytesFromBase64(data.audioBase64));
  return file.uri;
}

/** Speak with the studio voice. Rejects (before any sound) if it can't, so the device voice can take over. */
export async function speakStudio(text: string, voice: string, rate: number, onDone?: () => void): Promise<void> {
  stopCloudVoice();
  const mine = token;
  const uri = await fetchStudioAudio(text, voice, rate);
  if (mine !== token) return; // something else started or stopped speaking meanwhile
  player = createAudioPlayer(uri);
  sub = player.addListener('playbackStatusUpdate', (status) => {
    if (status.didJustFinish) {
      sub?.remove();
      sub = null;
      onDone?.();
    }
  });
  player.play();
}
