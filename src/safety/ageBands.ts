import type { AgeBand } from './types.ts';

export type MathSkill =
  | 'counting'
  | 'addition'
  | 'subtraction'
  | 'multiplication'
  | 'division'
  | 'fractions'
  | 'comparing'
  | 'missing'
  | 'patterns'
  | 'timestables'
  | 'time'
  | 'money'
  | 'wordproblems';

export interface AgeBandConfig {
  band: AgeBand;
  label: string;
  readingLevel: string;
  /** Longest answer the child sees; longer output is trimmed at a sentence. */
  maxAnswerWords: number;
  maxSentenceWords: number;
  vocabulary: string;
  contentRules: string[];
  features: {
    /** Show a keyboard as well as the talk button. */
    typing: boolean;
    homeworkPhoto: boolean;
    mathSkills: MathSkill[];
    storyPages: number;
    cowriteTurns: number;
    quizQuestions: number;
    /** History topics like wars can be discussed gently (8–12 only). */
    gentleHistory: boolean;
  };
}

export const AGE_BANDS: Record<AgeBand, AgeBandConfig> = {
  '4-7': {
    band: '4-7',
    label: 'Sprouts (ages 4–7)',
    readingLevel: 'pre-K to 2nd grade',
    maxAnswerWords: 55,
    maxSentenceWords: 10,
    vocabulary:
      'Use very short sentences (10 words or fewer) and everyday words a ' +
      'kindergartner knows. Explain any new word right away with a picture-like ' +
      'comparison ("as tall as a giraffe").',
    contentRules: [
      'No wars, weapons, death details, illness details or scary creatures.',
      'If something sad comes up, keep it brief and comforting and suggest hugging a grown-up.',
      'Avoid numbers bigger than 100; compare sizes to familiar things instead.',
    ],
    features: {
      typing: false,
      homeworkPhoto: true,
      mathSkills: ['counting', 'addition', 'subtraction', 'comparing', 'missing', 'patterns', 'fractions', 'time', 'money', 'wordproblems'],
      storyPages: 4,
      cowriteTurns: 3,
      quizQuestions: 3,
      gentleHistory: false,
    },
  },
  '8-12': {
    band: '8-12',
    label: 'Saplings (ages 8–12)',
    readingLevel: '3rd to 6th grade',
    maxAnswerWords: 110,
    maxSentenceWords: 18,
    vocabulary:
      'Use clear sentences (18 words or fewer) at a 3rd–6th grade reading ' +
      'level. You may introduce one real science or vocabulary word per answer ' +
      'and explain it.',
    contentRules: [
      'History (including wars) may be explained factually and gently, with no graphic detail.',
      'No graphic violence, romance, drugs, alcohol, gambling or horror.',
      'Encourage checking facts with a teacher, parent or library book.',
    ],
    features: {
      typing: true,
      homeworkPhoto: true,
      mathSkills: ['addition', 'subtraction', 'timestables', 'multiplication', 'division', 'comparing', 'missing', 'patterns', 'fractions', 'time', 'money', 'wordproblems'],
      storyPages: 6,
      cowriteTurns: 5,
      quizQuestions: 3,
      gentleHistory: true,
    },
  },
};
