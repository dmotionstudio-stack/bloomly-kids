/**
 * The one entry point rooms use to talk to the guide.
 *
 * - Mock mode (no Supabase env, or no parent signed in): the guarded pipeline
 *   runs on the device with the mock generator.
 * - Cloud mode: the pipeline still runs on the device first, so disclosures and
 *   redirects are answered instantly and never sent anywhere. Safe turns go to
 *   the `kid-chat` Edge Function, which runs the same pipeline again with the
 *   real model (the AI key lives only there). Its answer is checked once more
 *   here before the child sees it.
 */
import { guide } from '../character/persona';
import { hasParentSession, supabase } from '../lib/supabase';
import { runGuardedTurn, type Generate, type TurnRequest, type TurnResult } from '../safety/pipeline';
import { mockGenerate } from './mock';

export type { TurnRequest, TurnResult };

/**
 * `local` is an on-device generator (like the Homework coach). When given, the
 * turn still goes through the input filter and output check, but nothing is
 * sent to the cloud.
 */
export async function askGuide(req: TurnRequest, onDevice?: Generate): Promise<TurnResult> {
  if (onDevice) return runGuardedTurn(req, onDevice, guide);
  if (!supabase || !(await hasParentSession())) {
    return runGuardedTurn(req, mockGenerate, guide);
  }
  let serverVerdict: TurnResult | null = null;
  const remote: Generate = async () => {
    const { data, error } = await supabase!.functions.invoke<TurnResult>('kid-chat', { body: req });
    if (error || !data) throw error ?? new Error('empty response');
    if (data.kind !== 'answer') {
      serverVerdict = data;
      return '';
    }
    return data.data !== undefined ? JSON.stringify(data.data) : data.text;
  };
  const local = await runGuardedTurn(req, remote, guide);
  return serverVerdict ?? local;
}

export function aiModeLabel(): string {
  return supabase ? 'Cloud AI (when a parent account is signed in)' : 'Practice mode (mock AI, nothing leaves this device)';
}
