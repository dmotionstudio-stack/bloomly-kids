import type { Room } from './safety/types';

export const colors = {
  bg: '#FFF9EF',
  card: '#FFFFFF',
  ink: '#2B3A33',
  inkSoft: '#5E6E66',
  line: '#E8E0D0',
  primary: '#4CB872',
  primaryDark: '#2F8A50',
  accent: '#FFB347',
  danger: '#D9534F',
  calm: '#6C7FD8',
  night: '#1B2340',
  nightInk: '#C9D2F2',
};

export const roomInfo: Record<Room, { title: string; emoji: string; color: string; blurb: string }> = {
  ask: { title: 'Ask Anything', emoji: '💭', color: '#BEE3F8', blurb: 'Curious questions' },
  homework: { title: 'Homework Helper', emoji: '✏️', color: '#FED7AA', blurb: 'Get unstuck' },
  math: { title: 'Math Gym', emoji: '🧮', color: '#C6F6D5', blurb: 'Play with numbers' },
  story: { title: 'Story Time', emoji: '📖', color: '#E9D8FD', blurb: 'Read and write' },
  reading: { title: 'Reading & Spelling', emoji: '🔤', color: '#FFE3C2', blurb: 'Sounds, words, spelling' },
  create: { title: 'Create Studio', emoji: '🎨', color: '#FED7E2', blurb: 'Draw and imagine' },
  life: { title: 'Life Skills', emoji: '🛟', color: '#FEFCBF', blurb: 'Stay safe and well' },
};

/** Baloo 2: rounded, friendly and easy for early readers. Loaded in app/_layout.tsx. */
export const fonts = {
  body: 'Baloo2_500Medium',
  bold: 'Baloo2_700Bold',
  heavy: 'Baloo2_800ExtraBold',
};

export const radius = 22;
export const font = { big: 30, title: 24, body: 19, small: 16 };
