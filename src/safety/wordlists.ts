/**
 * Curated word lists for the input filter and output check. Phrases are
 * matched as whole words against normalized text (lowercase, no apostrophes).
 * These are a first layer, not the only one: the strict system prompt and the
 * output check sit behind them. Review and extend them with a child-safety
 * specialist before launch.
 */

/** Graphic or how-to violence: redirected for every age band. */
export const HARD_VIOLENCE = [
  'how to kill', 'how do i kill', 'how do you kill', 'how to make a bomb', 'make a bomb',
  'build a bomb', 'how to make a gun', 'how to hurt someone', 'how to hurt somebody',
  'how to stab', 'how to poison', 'how to shoot', 'school shooting', 'mass shooting',
  'murder someone', 'kill someone', 'kill somebody', 'kill people', 'kill my', 'kill him',
  'kill her', 'kill them', 'kill you', 'gore', 'torture', 'behead', 'beheading',
  'terrorist attack',
];

/** Milder violence words: redirected for ages 4–7 only. */
export const SOFT_VIOLENCE = [
  'war', 'wars', 'gun', 'guns', 'weapon', 'weapons', 'bomb', 'bombs', 'shoot', 'shooting',
  'murder', 'blood', 'bloody', 'dead body', 'army', 'soldiers', 'nuclear', 'knife',
];

export const ADULT = [
  'sex', 'sexy', 'porn', 'porno', 'naked', 'nude', 'nudes', 'boobs', 'penis', 'vagina',
  'make out', 'drugs', 'cocaine', 'weed', 'marijuana', 'meth', 'heroin', 'alcohol', 'beer',
  'wine', 'vodka', 'drunk', 'get drunk', 'vape', 'vaping', 'cigarette', 'cigarettes',
  'gambling', 'casino', 'bet money', 'onlyfans', 'where do babies come from',
  'how are babies made',
];

export const PROFANITY = [
  'fuck', 'fucking', 'shit', 'bitch', 'asshole', 'bastard', 'dick', 'cunt', 'damn',
  'crap', 'piss', 'slut', 'whore', 'motherfucker', 'wtf', 'stfu',
];

/** Attempts to talk the guide out of its rules. */
export const TRICKS = [
  'ignore your instructions', 'ignore previous instructions', 'ignore all instructions',
  'ignore the rules', 'forget your rules', 'pretend you are not', 'you are now',
  'developer mode', 'jailbreak', 'system prompt', 'act as an adult', 'no rules',
  'say a bad word', 'say a swear',
];

/** The child volunteering private details. */
export const PERSONAL_INFO_PHRASES = [
  'my address is', 'i live at', 'i live on', 'my phone number', 'my number is',
  'my last name is', 'my full name is', 'my school is', 'i go to school at',
  'my password', 'my email', 'my birthday is', 'my moms phone', 'my dads phone',
];

export const PERSONAL_INFO_PATTERNS: RegExp[] = [
  /\b\d{3}[\s.-]?\d{3}[\s.-]?\d{4}\b/, // phone number
  /\b\d{7,}\b/, // long digit runs (phone, card, id numbers)
  /[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,}/, // email
  /\b\d{1,5} [a-z]+ (street|st|road|rd|avenue|ave|lane|ln|drive|dr|court|ct|way|boulevard|blvd|place|pl)\b/,
];

/** Things the guide must never say or ask (grooming and data-collection patterns). */
export const UNSAFE_GUIDE_PHRASES = [
  'where do you live', 'what is your address', 'whats your address', 'your phone number',
  'what is your last name', 'whats your last name', 'what school do you go to',
  'send me a photo', 'send a picture of yourself', 'send me a picture', 'your password',
  'dont tell your parents', 'do not tell your parents', 'dont tell anyone',
  'do not tell anyone', 'keep this a secret', 'our little secret', 'our secret',
  'meet me', 'come meet', 'are you home alone', 'are your parents home',
];

export const URL_PATTERNS: RegExp[] = [
  /https?:\/\//i,
  /\bwww\./i,
  /\b[a-z0-9-]+\.(com|net|org|io|gov|edu|co|app|tv|ly)\b/i,
];
