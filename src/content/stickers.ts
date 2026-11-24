/**
 * The sticker book. Every sticker is earned by trying, finishing or being
 * brave, never by speed, time spent or coming back daily, and nothing is ever
 * lost. There is nothing to buy.
 */
export type StickerId =
  | 'first-question'
  | 'curious-5'
  | 'quiz-star'
  | 'math-first'
  | 'kept-trying'
  | 'math-10'
  | 'level-up'
  | 'homework-hero'
  | 'story-read'
  | 'story-writer'
  | 'bedtime'
  | 'artist'
  | 'safety-star'
  | 'practice-call'
  | 'know-my-info'
  | 'clean-hands'
  | 'calm-breath'
  | 'sound-sleuth'
  | 'sight-star'
  | 'speller'
  | 'reader'
  | 'hint-hero';

export interface Sticker {
  id: StickerId;
  emoji: string;
  name: string;
  how: string;
}

export const STICKERS: Sticker[] = [
  { id: 'first-question', emoji: '💭', name: 'Big Wonder', how: 'Ask your first question' },
  { id: 'curious-5', emoji: '🔭', name: 'Super Curious', how: 'Ask 5 questions' },
  { id: 'quiz-star', emoji: '⭐', name: 'Quiz Star', how: 'Get 3 out of 3 on a mini-quiz' },
  { id: 'math-first', emoji: '🧮', name: 'Number Sprout', how: 'Try your first Math Gym problem' },
  { id: 'kept-trying', emoji: '💪', name: 'Never Give Up', how: 'Get one right after trying again' },
  { id: 'math-10', emoji: '🏋️', name: 'Brain Workout', how: 'Try 10 math problems' },
  { id: 'level-up', emoji: '🚀', name: 'Level Up', how: 'Reach level 2 in any Math Gym game' },
  { id: 'homework-hero', emoji: '✏️', name: 'Homework Hero', how: 'Work through a homework problem' },
  { id: 'story-read', emoji: '📖', name: 'Bookworm', how: 'Finish a story' },
  { id: 'story-writer', emoji: '🪄', name: 'Story Maker', how: 'Write a story with Bloom' },
  { id: 'bedtime', emoji: '🌙', name: 'Sweet Dreams', how: 'Finish a bedtime story' },
  { id: 'artist', emoji: '🎨', name: 'Little Artist', how: 'Save a creation to your gallery' },
  { id: 'safety-star', emoji: '🛟', name: 'Safety Star', how: 'Pick the safe choice in a “What do you do if…”' },
  { id: 'practice-call', emoji: '📞', name: 'Brave Caller', how: 'Finish a practice emergency call' },
  { id: 'know-my-info', emoji: '🏠', name: 'I Know My Info', how: 'Win the “Know my info” game' },
  { id: 'clean-hands', emoji: '🧼', name: 'Healthy Habits', how: 'Finish a healthy habit' },
  { id: 'calm-breath', emoji: '🌸', name: 'Calm Breather', how: 'Try a calm-down tool' },
  { id: 'sound-sleuth', emoji: '🔍', name: 'Sound Sleuth', how: 'Get a sound or word-part question right' },
  { id: 'sight-star', emoji: '👀', name: 'Sight Word Star', how: 'Find a sight word by listening' },
  { id: 'speller', emoji: '✏️', name: 'Super Speller', how: 'Spell a word right' },
  { id: 'reader', emoji: '📚', name: 'Story Detective', how: 'Finish reading a passage and its questions' },
  { id: 'hint-hero', emoji: '💡', name: 'Smart Asker', how: 'Use a hint to work something out yourself' },
];

export const stickerById = (id: StickerId) => STICKERS.find((s) => s.id === id)!;
