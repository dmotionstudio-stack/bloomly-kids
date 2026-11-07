/**
 * speak: turns Bloom's reply into a studio-quality voice with Azure AI Speech.
 * The Azure key lives only here (Edge Function secrets), never in the app.
 *
 * Only Bloom's own words are sent, never what the child said, and the text
 * is not stored. The voice must be on the reviewed allowlist, and the text is
 * XML-escaped (see ../_shared/azureVoice.ts).
 *
 * Secrets:  AZURE_SPEECH_KEY   AZURE_SPEECH_REGION (e.g. eastus)
 * TODO(real-keys): create the Azure Speech resource and set both secrets, and
 * add per-parent rate limiting.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildSsml, cloudVoiceById, DEFAULT_CLOUD_VOICE, MAX_SPEAK_CHARS } from '../_shared/azureVoice.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'POST only' }, 405);

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: request.headers.get('Authorization') ?? '' } },
  });
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return json({ error: 'parent sign-in required' }, 401);

  const key = Deno.env.get('AZURE_SPEECH_KEY');
  const region = Deno.env.get('AZURE_SPEECH_REGION');
  if (!key || !region) return json({ error: 'voice not configured' }, 503);

  let body: { text?: unknown; voice?: unknown; rate?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad json' }, 400);
  }
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text || text.length > MAX_SPEAK_CHARS * 2) return json({ error: 'bad text' }, 400);
  const voice = cloudVoiceById(typeof body.voice === 'string' ? body.voice : null)?.id ?? DEFAULT_CLOUD_VOICE.girl;
  const rate = typeof body.rate === 'number' ? body.rate : 1;

  const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': key,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'bloomly-kids',
    },
    body: buildSsml(text, voice, rate),
  });
  if (!res.ok) return json({ error: `voice service error ${res.status}` }, 502);
  return json({ audioBase64: toBase64(new Uint8Array(await res.arrayBuffer())), voice });
});
