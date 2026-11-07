import { useCallback } from 'react';
import { guide } from '../character/persona';
import { stickerById, type StickerId } from '../content/stickers';
import { speak } from '../lib/voice';
import { useStore } from '../state/store';
import { useCelebrate } from './Celebrate';

/**
 * `award(id)` adds a sticker the first time it is earned and celebrates it.
 * `cheer()` is a small celebration for finishing something (no sticker).
 */
export function useAward() {
  const { state, updateProgress } = useStore();
  const celebrate = useCelebrate();

  const award = useCallback(
    (id: StickerId, opts: { quiet?: boolean } = {}): boolean => {
      if (state.progress.stickers?.[id]) return false;
      const st = stickerById(id);
      updateProgress((p) => ({ ...p, stickers: { ...p.stickers, [id]: new Date().toISOString() } }), { room: 'life', metric: 'sticker', skill: id });
      celebrate({ emoji: st.emoji, title: `New sticker: ${st.name}!`, subtitle: st.how, quiet: opts.quiet });
      if (state.settings.voiceOn && !opts.quiet) {
        // Let the room's own line finish first, then cheer.
        setTimeout(() => speak(`You earned the ${st.name} sticker!`, { band: state.profile?.band ?? '4-7' }), 1800);
      }
      return true;
    },
    [state.progress.stickers, state.settings.voiceOn, state.profile?.band, updateProgress, celebrate],
  );

  const cheer = useCallback(() => celebrate(), [celebrate]);

  return { award, cheer, has: (id: StickerId) => Boolean(state.progress.stickers?.[id]), guideName: guide.name };
}
