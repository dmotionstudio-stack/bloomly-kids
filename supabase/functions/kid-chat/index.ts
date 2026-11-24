/**
 * kid-chat: the only place the AI key lives.
 *
 * Every request runs the same guarded pipeline the app uses (input filter ->
 * strict per-room, per-band system prompt -> model -> output check), here on
 * the server, so a modified app cannot skip it. No web browsing or tools are
 * given to the model.
 *
 * The AI provider is NOT chosen yet. The function speaks the widely used
 * OpenAI-compatible chat-completions format so any provider with that API can
 * be plugged in through secrets:
 *   AI_API_URL   e.g. https://<provider>/v1/chat/completions
 *   AI_API_KEY   provider key (never shipped in the app)
 *   AI_MODEL     model name
 *   MODERATION_URL / MODERATION_KEY  optional extra moderation endpoint
 *
 * TODO(real-keys): pick a provider (ask the product owner; it is a paid
 * decision), set the secrets, and add per-parent rate limiting.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';
import { guide } from '../_shared/character/persona.ts';
import { runGuardedTurn, type Generate, type TurnRequest } from '../_shared/safety/pipeline.ts';
import type { AgeBand, HelplineRegion, Room, Task } from '../_shared/safety/types.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ROOMS: Room[] = ['ask', 'homework', 'math', 'story', 'reading', 'create', 'life'];
const TASKS: Task[] = ['answer', 'cool_fact', 'quiz', 'story_from', 'picture', 'coach', 'worksheet', 'cowrite', 'personalize', 'creature', 'song', 'story', 'scenario'];
const BANDS: AgeBand[] = ['4-7', '8-12'];
const REGIONS: HelplineRegion[] = ['US', 'CA', 'UK', 'AU', 'OTHER'];
const MAX_IMAGE_BASE64 = 2_000_000;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

const strings = (v: unknown, max: number) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((s) => s.slice(0, 40)).slice(0, max) : [];

/** Rebuild the request from known fields only; anything else is dropped. */
function sanitize(body: Record<string, unknown>): TurnRequest | null {
  const room = body.room as Room;
  const task = body.task as Task;
  const band = body.band as AgeBand;
  if (!ROOMS.includes(room) || !TASKS.includes(task) || !BANDS.includes(band)) return null;
  const s = (body.settings ?? {}) as Record<string, unknown>;
  const history = Array.isArray(body.history)
    ? (body.history as { role?: string; text?: unknown }[])
        .filter((m) => (m.role === 'child' || m.role === 'guide') && typeof m.text === 'string')
        .slice(-8)
        .map((m) => ({ role: m.role as 'child' | 'guide', text: (m.text as string).slice(0, 600) }))
    : [];
  const image = typeof body.imageBase64 === 'string' && body.imageBase64.length <= MAX_IMAGE_BASE64 ? body.imageBase64 : undefined;
  return {
    room,
    task,
    band,
    text: typeof body.text === 'string' ? body.text.slice(0, 500) : '',
    history,
    settings: {
      allowedTopics: strings(s.allowedTopics, 20),
      blockedTopics: strings(s.blockedTopics, 50),
      helplineRegion: REGIONS.includes(s.helplineRegion as HelplineRegion) ? (s.helplineRegion as HelplineRegion) : 'US',
    },
    nickname: typeof body.nickname === 'string' ? body.nickname.slice(0, 20) : undefined,
    bedtime: body.bedtime === true,
    context: body.context && typeof body.context === 'object' ? (body.context as Record<string, unknown>) : undefined,
    imageBase64: room === 'homework' ? image : undefined,
  };
}

async function moderate(text: string): Promise<boolean> {
  const url = Deno.env.get('MODERATION_URL');
  if (!url) return true; // the shared input filter and output check still run
  // TODO(real-keys): adapt to the chosen provider's moderation response shape.
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${Deno.env.get('MODERATION_KEY') ?? ''}` },
    body: JSON.stringify({ input: text }),
  });
  if (!res.ok) return false;
  const data = await res.json();
  return !data?.results?.[0]?.flagged;
}

const callModel: Generate = async ({ system, messages, req }) => {
  const url = Deno.env.get('AI_API_URL');
  const key = Deno.env.get('AI_API_KEY');
  const model = Deno.env.get('AI_MODEL');
  if (!url || !key || !model) throw new Error('AI provider not configured');

  const chat = messages.map((m) => ({ role: m.role === 'child' ? 'user' : 'assistant', content: m.text }));
  if (req.imageBase64) {
    // Worksheet photo: sent for this request only, never stored.
    chat.push({
      role: 'user',
      content: [
        { type: 'text', text: 'Here is a photo of my worksheet.' },
        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${req.imageBase64}` } },
      ] as unknown as string,
    });
  }
  if (!chat.length) chat.push({ role: 'user', content: 'Please continue.' });

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, temperature: 0.6, max_tokens: 500, messages: [{ role: 'system', content: system }, ...chat] }),
  });
  if (!res.ok) throw new Error(`model error ${res.status}`);
  const data = await res.json();
  const text: string = data?.choices?.[0]?.message?.content ?? '';
  if (!(await moderate(text))) return '';
  return text;
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'POST only' }, 405);

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: request.headers.get('Authorization') ?? '' } },
  });
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return json({ error: 'parent sign-in required' }, 401);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad json' }, 400);
  }
  const req = sanitize(body);
  if (!req) return json({ error: 'bad request' }, 400);

  // Parent topic blocks saved in the cloud apply even if the device omits them (RLS scopes this to the parent).
  const { data: rows } = await supabase.from('child_settings').select('blocked_topics');
  for (const r of rows ?? []) req.settings.blockedTopics.push(...((r.blocked_topics as string[]) ?? []));

  const result = await runGuardedTurn(req, callModel, guide);
  return json(result);
});
