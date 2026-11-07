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
  create: { title: 'Create Studio', emoji: '🎨', color: '#FED7E2', blurb: 'Draw and imagine' },
  life: { title: 'Life Skills', emoji: '🛟', color: '#FEFCBF', blurb: 'Stay safe and well' },
};

export const radius = 18;
export const font = { big: 26, title: 22, body: 18, small: 15 };
