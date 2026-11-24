export type AgeBand = '4-7' | '8-12';

export type Room = 'ask' | 'homework' | 'math' | 'story' | 'reading' | 'create' | 'life';

/** What the child asked the room to do. Each room supports a few tasks. */
export type Task =
  | 'answer'
  | 'cool_fact'
  | 'quiz'
  | 'story_from'
  | 'picture'
  | 'coach'
  | 'worksheet'
  | 'cowrite'
  | 'personalize'
  | 'creature'
  | 'song'
  | 'story'
  | 'scenario';

export type RedirectCategory =
  | 'violence'
  | 'adult'
  | 'personal_info'
  | 'blocked_topic'
  | 'trick'
  | 'profanity';

export type DisclosureType = 'self_harm' | 'abuse' | 'danger';

export type HelplineRegion = 'US' | 'CA' | 'UK' | 'AU' | 'OTHER';

export interface SafetySettings {
  /** Topics the parent is happy for the guide to talk about. Empty = all curated topics. */
  allowedTopics: string[];
  /** Words or topics the parent wants redirected. */
  blockedTopics: string[];
  helplineRegion: HelplineRegion;
}

export interface ChatMessage {
  role: 'child' | 'guide';
  text: string;
}

export interface Helpline {
  name: string;
  forWhat: string;
  phone: string;
  text?: string;
}
