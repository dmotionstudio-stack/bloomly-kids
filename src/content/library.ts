/** Typed access to the bundled, curated content library. */
import type { AgeBand } from '../safety/types';
import factsJson from './facts.json';
import lifeJson from './lifeSkills.json';
import storiesJson from './stories.json';

export interface QuizQuestion {
  q: string;
  choices: string[];
  answer: number;
}

export interface FactEntry {
  id: string;
  topic: string;
  keywords: string[];
  answer: Record<AgeBand, string>;
  coolFact: string;
  emoji: string[];
  quiz: QuizQuestion[];
  storySeed: string;
}

export interface Story {
  id: string;
  title: string;
  emoji: string;
  bands: AgeBand[];
  bedtime?: boolean;
  pages: string[];
}

export interface Pick {
  id: string;
  label: string;
  emoji: string;
  fix?: string;
}

export interface Scenario {
  id: string;
  emoji: string;
  title: string;
  bands: AgeBand[];
  /** 1 = first steps, 2 = building skills, 3 = real-world challenges. */
  level: number;
  prompt: string;
  choices: { text: string; safe: boolean; feedback: string }[];
  keyStep: string;
}

export interface Routine {
  id: string;
  emoji: string;
  title: string;
  seconds: number;
  level: number;
  bands: AgeBand[];
  /** True when the steps have one right order (used by the Put It In Order game). */
  ordered: boolean;
  steps: string[];
  tip: string;
}

export interface SortGame {
  id: string;
  emoji: string;
  title: string;
  level: number;
  bands: AgeBand[];
  question: string;
  buckets: { id: 'a' | 'b'; label: string; emoji: string }[];
  items: { text: string; emoji: string; bucket: 'a' | 'b' }[];
}

export interface Feeling {
  id: string;
  emoji: string;
  label: string;
  body: string;
}

export interface CalmTool {
  id: string;
  emoji: string;
  title: string;
  steps: string[];
}

export const facts = factsJson.entries as FactEntry[];
export const stories = storiesJson.stories as Story[];
export const cowrite = storiesJson.cowrite as {
  heroes: Pick[];
  settings: Pick[];
  problems: Pick[];
  choiceBank: string[];
};
export const scenarios = lifeJson.scenarios as Scenario[];
export const routines = lifeJson.routines as Routine[];
export const sortGames = lifeJson.games as SortGame[];
export const feelings = lifeJson.feelings as Feeling[];
export const calmTools = lifeJson.calmTools as CalmTool[];

/** Topics a parent can allow in Ask Anything. */
export const TOPICS = ['animals', 'space', 'nature', 'oceans', 'weather', 'dinosaurs', 'body', 'science', 'art', 'music', 'history', 'geography'];

/** Find the curated fact that best matches a question, by keyword overlap. */
export function findFact(question: string): FactEntry | null {
  const words = ` ${question.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ')} `;
  let best: FactEntry | null = null;
  let bestScore = 0;
  for (const f of facts) {
    const score = f.keywords.filter((k) => words.includes(` ${k} `)).length;
    if (score > bestScore) {
      best = f;
      bestScore = score;
    }
  }
  return best;
}

export function storiesFor(band: AgeBand, bedtime = false): Story[] {
  return stories.filter((s) => s.bands.includes(band) && (!bedtime || s.bedtime));
}
