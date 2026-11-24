/** Friendly names for the Math Gym topics and the Reading skills, shared by the rooms and the parent report. */
import type { MathSkill } from '../safety/ageBands';

export const MATH_LABEL: Record<MathSkill, string> = {
  counting: '🧱 Counting',
  addition: '➕ Adding',
  subtraction: '➖ Taking away',
  comparing: '⚖️ Bigger or smaller',
  missing: '🕵️ Missing number',
  patterns: '🔮 What comes next',
  timestables: '✖️ Times tables',
  multiplication: '🧮 Mixed times',
  division: '➗ Sharing',
  fractions: '🍕 Fractions',
  time: '🕒 Telling time',
  money: '🪙 Money',
  wordproblems: '📖 Word problems',
};

export type ReadingSkill = 'phonics' | 'sightwords' | 'spelling' | 'comprehension';

export const READING_LABEL: Record<ReadingSkill, string> = {
  phonics: '🔤 Sounds and word parts',
  sightwords: '👀 Sight words',
  spelling: '✏️ Spelling',
  comprehension: '📚 Reading questions',
};

export const READING_SKILLS: ReadingSkill[] = ['phonics', 'sightwords', 'spelling', 'comprehension'];
