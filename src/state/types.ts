import { guide, type VoiceStyle } from '../character/persona';
import type { StickerId } from '../content/stickers';
import type { ReadingSkill } from '../content/skillLabels';
import type { SkillProgress } from '../lib/adaptive';
import type { MathSkill } from '../safety/ageBands';
import type { AgeBand, HelplineRegion, RedirectCategory, Room } from '../safety/types';

/** Data minimization: a nickname and an age band. No birthday, no full name, no photo. */
export interface ChildProfile {
  nickname: string;
  band: AgeBand;
}

export interface ParentSettings {
  /** 0 means no daily limit. */
  dailyMinutes: number;
  allowedTopics: string[];
  blockedTopics: string[];
  /** Show redirects (violence, adult, personal info) as flagged moments. */
  notifyOnRedirect: boolean;
  helplineRegion: HelplineRegion;
  voiceOn: boolean;
  /** Which kid voice Bloom uses. */
  voiceStyle: VoiceStyle;
  /** A specific device voice the parent chose, or null to use the most natural one for the style. */
  voiceId: string | null;
  /** Use the studio (cloud) voice when a parent account is signed in. */
  /** Web prototype: a Kokoro human voice id, 'auto', or null for off. */
  humanVoice: string | null;
  /** 0 natural, 1 a bit younger, 2 young kid: a gentle pitch lift on the human and device voices. */
  youngerVoice: number;
  studioVoiceOn: boolean;
  /** A specific studio voice, or null for the default for the girl/boy choice. */
  studioVoiceId: string | null;
}

export interface Consent {
  granted: boolean;
  grantedAt: string | null;
  /** Bump when the privacy notice changes so parents re-consent. */
  noticeVersion: string;
  method: 'device_parent_gate' | 'cloud_account' | null;
}

export interface Usage {
  /** Local calendar day, YYYY-MM-DD. */
  day: string;
  seconds: number;
  bonusMinutes: number;
}

/** Per-topic adaptive progress (level, accuracy, effort and the mistakes made). See lib/adaptive.ts. */
export type MathSkillProgress = SkillProgress;

export interface Progress {
  questionsAsked: number;
  topics: Record<string, number>;
  /** Homework: struggle areas only (subject -> hints and sessions). Never transcripts. */
  homework: Record<string, { sessions: number; hints: number; solvedAlone: number }>;
  math: Partial<Record<MathSkill, MathSkillProgress>>;
  /** Days with any practice, for the effort streak. */
  practiceDays: string[];
  storiesRead: string[];
  storiesWritten: number;
  scenariosDone: string[];
  routinesDone: Record<string, number>;
  infoGameWins: number;
  creations: number;
  /** Sticker book: when each sticker was earned. Never taken away. */
  stickers: Partial<Record<StickerId, string>>;
  mathTries: number;
  /** Effort points from Math Gym, Reading and Homework (trying, retrying, using hints; never speed). */
  effortPoints?: number;
  /** Reading room: adaptive progress per skill (level, accuracy, mistakes). */
  reading?: Partial<Record<ReadingSkill, SkillProgress>>;
  /** Curated items the child finds tricky ("spell:because", "sound:sh") and how often. Never child text. */
  readingTrouble?: Record<string, number>;
  passagesRead?: string[];
  spelledWords?: string[];
  sightKnown?: string[];
  /** Homework struggle areas by curated concept key ("math:subtraction"). Counts only, never child text. */
  homeworkConcepts?: Record<string, { sessions: number; hints: number; slips: number; solvedAlone: number }>;
  /** Slip types seen in Homework Helper ("added_instead", "wrong_ending"), counted. */
  homeworkSlips?: Record<string, number>;
}

export interface FlaggedMoment {
  id: string;
  at: string;
  room: Room;
  category: RedirectCategory;
  /** Short, redacted snippet; personal info is never stored. */
  snippet: string;
}

export interface Stroke {
  color: string;
  width: number;
  d: string;
}

export interface GalleryItem {
  id: string;
  at: string;
  strokes: Stroke[];
  description: string;
  kind: 'story' | 'creature' | 'song' | 'drawing';
  result: unknown;
}

export interface AppState {
  version: 1;
  profile: ChildProfile | null;
  settings: ParentSettings;
  consent: Consent;
  usage: Usage;
  progress: Progress;
  flags: FlaggedMoment[];
  gallery: GalleryItem[];
}

export const NOTICE_VERSION = '2026-11-draft';

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function initialState(): AppState {
  return {
    version: 1,
    profile: null,
    settings: {
      dailyMinutes: 30,
      allowedTopics: [],
      blockedTopics: [],
      notifyOnRedirect: true,
      helplineRegion: 'US',
      voiceOn: true,
      voiceStyle: guide.voice.defaultStyle,
      voiceId: null,
      humanVoice: null,
      youngerVoice: 0,
      studioVoiceOn: true,
      studioVoiceId: null,
    },
    consent: { granted: false, grantedAt: null, noticeVersion: NOTICE_VERSION, method: null },
    usage: { day: todayKey(), seconds: 0, bonusMinutes: 0 },
    progress: {
      questionsAsked: 0,
      topics: {},
      homework: {},
      math: {},
      practiceDays: [],
      storiesRead: [],
      storiesWritten: 0,
      scenariosDone: [],
      routinesDone: {},
      infoGameWins: 0,
      creations: 0,
      stickers: {},
      mathTries: 0,
      effortPoints: 0,
      reading: {},
      readingTrouble: {},
      passagesRead: [],
      spelledWords: [],
      sightKnown: [],
    },
    flags: [],
    gallery: [],
  };
}
