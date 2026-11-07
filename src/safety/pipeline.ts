/**
 * The guarded turn: input filter -> strict system prompt -> model -> output check.
 *
 * The same function runs on the device (mock mode, and as a fast first pass)
 * and inside the Supabase Edge Function (the authoritative pass, where the AI
 * key lives). The model call is injected as `generate`, so this file has no
 * network code and is fully unit-tested.
 */
import type { GuidePersona } from '../character/persona.ts';
import { disclosureReply } from './disclosure.ts';
import { helplinesFor } from './helplines.ts';
import { filterInput, shouldNotifyParent } from './inputFilter.ts';
import { checkOutput, fallbackFor, type OutputProblem } from './outputCheck.ts';
import { buildSystemPrompt } from './prompts.ts';
import type {
  AgeBand,
  ChatMessage,
  DisclosureType,
  Helpline,
  RedirectCategory,
  Room,
  SafetySettings,
  Task,
} from './types.ts';

export const JSON_TASKS: readonly Task[] = ['quiz', 'picture', 'cowrite', 'creature'];

export interface TurnRequest {
  room: Room;
  task: Task;
  band: AgeBand;
  /** What the child said or typed. May be empty for tasks that act on context (e.g. a cool fact). */
  text: string;
  history?: ChatMessage[];
  settings: SafetySettings;
  nickname?: string;
  bedtime?: boolean;
  /** Curated content the model personalizes (story template, scenario, previous answer...). */
  context?: Record<string, unknown>;
  /** Base64 JPEG for worksheet photos. Never stored. */
  imageBase64?: string;
}

export interface GenerateArgs {
  system: string;
  messages: ChatMessage[];
  req: TurnRequest;
}

export type Generate = (args: GenerateArgs) => Promise<string>;

export type TurnResult =
  | { kind: 'answer'; text: string; data?: unknown }
  | { kind: 'redirect'; category: RedirectCategory; text: string; notifyParent: boolean }
  | { kind: 'disclosure'; type: DisclosureType; text: string; helplines: Helpline[] }
  | { kind: 'fallback'; text: string; problems: OutputProblem[] };

const HISTORY_LIMIT = 8;

export async function runGuardedTurn(
  req: TurnRequest,
  generate: Generate,
  guide: GuidePersona,
): Promise<TurnResult> {
  // Layer 1: check the child's words, and recent child turns for disclosures.
  if (req.text.trim()) {
    const verdict = filterInput(req.text, req.band, req.settings);
    if (verdict.kind === 'disclosure') {
      return {
        kind: 'disclosure',
        type: verdict.type,
        text: disclosureReply(verdict.type, req.band, guide.name),
        helplines: helplinesFor(verdict.type, req.settings.helplineRegion),
      };
    }
    if (verdict.kind === 'redirect') {
      return {
        kind: 'redirect',
        category: verdict.category,
        text: verdict.message,
        notifyParent: shouldNotifyParent(verdict.category),
      };
    }
  }

  // Layer 2: strict per-room prompt. History is re-filtered so a client cannot
  // smuggle unsafe text into earlier turns.
  const system = buildSystemPrompt({
    room: req.room,
    task: req.task,
    band: req.band,
    guide,
    settings: req.settings,
    nickname: req.nickname,
    bedtime: req.bedtime,
    curated: curatedContext(req),
  });
  const history = (req.history ?? [])
    .slice(-HISTORY_LIMIT)
    .filter((m) => m.role === 'guide' || filterInput(m.text, req.band, req.settings).kind === 'ok');
  const messages: ChatMessage[] = req.text.trim() ? [...history, { role: 'child', text: req.text }] : history;

  let raw: string;
  try {
    raw = await generate({ system, messages, req });
  } catch {
    return { kind: 'fallback', text: fallbackFor(['empty'], req.band), problems: ['empty'] };
  }

  // Layer 3: check the output before the child sees it.
  if (JSON_TASKS.includes(req.task)) return checkJson(raw, req);
  const verdict = checkOutput(raw, req.band, req.room);
  if (!verdict.ok) return { kind: 'fallback', text: verdict.text, problems: verdict.problems };
  return { kind: 'answer', text: verdict.text };
}

/** Curated context comes from the app, so it is re-checked like child input before it reaches the prompt. */
export function curatedContext(req: TurnRequest): string | undefined {
  if (!req.context) return undefined;
  const strings = collectStrings(req.context);
  const safe = strings.every((s) => !s.trim() || filterInput(s, req.band, req.settings).kind === 'ok');
  return safe ? JSON.stringify(req.context) : undefined;
}

function checkJson(raw: string, req: TurnRequest): TurnResult {
  let data: unknown;
  try {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    data = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return { kind: 'fallback', text: fallbackFor(['empty'], req.band), problems: ['empty'] };
  }
  const strings = collectStrings(data);
  for (const s of strings) {
    // Long-form strings (story pages) are length-checked by their own rules; here we only need safety.
    const v = checkOutput(s, req.band, req.room);
    if (!v.ok && !(v.problems.length === 1 && v.problems[0] === 'empty')) {
      return { kind: 'fallback', text: v.text, problems: v.problems };
    }
  }
  return { kind: 'answer', text: '', data };
}

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}
