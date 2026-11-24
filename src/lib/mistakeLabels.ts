/**
 * Plain-language names for the mistakes Math Gym, Reading and Homework Helper
 * can recognise. The parent report shows these instead of scores alone, so a
 * parent learns *what* is tricky ("adds when it should take away"), never what
 * the child said.
 */
export type MistakeReason =
  // math
  | 'added_instead'
  | 'subtracted_instead'
  | 'multiplied_instead'
  | 'off_by_one'
  | 'off_by_ten'
  | 'swapped_digits'
  | 'forgot_regroup'
  | 'neighbor_fact'
  | 'picked_total'
  | 'picked_result'
  | 'repeated_last'
  | 'wrong_step'
  | 'picked_other'
  | 'counted_wrong_part'
  | 'part_to_part'
  | 'flipped_fraction'
  | 'bigger_bottom_bigger'
  | 'added_bottoms'
  | 'hour_minute_swapped'
  | 'wrong_hour'
  | 'wrong_minute'
  | 'picked_divisor'
  | 'coin_value'
  | 'counted_coins'
  | 'missed_coin'
  | 'forgot_second_step'
  | 'wrong_operation'
  // reading and spelling
  | 'wrong_sound'
  | 'wrong_rhyme'
  | 'look_alike'
  | 'missing_letter'
  | 'extra_letter'
  | 'swapped_letters'
  | 'wrong_letter'
  | 'wrong_vowel'
  | 'misread_detail'
  | 'inference_gap'
  | 'wrong_count'
  | 'wrong_meaning'
  // homework
  | 'wrong_part_of_speech'
  | 'wrong_ending'
  | 'missing_capital'
  | 'missing_punctuation'
  | 'misconception'
  | 'wrong_place'
  | 'wrong_continent'
  | 'guess';

export const REASON_LABELS: Record<MistakeReason, string> = {
  added_instead: 'adds when the sign says to take away, multiply or share',
  subtracted_instead: 'takes away when the problem asks for more or for groups',
  multiplied_instead: 'multiplies when the problem is about sharing',
  off_by_one: 'is often one away (counting the starting number twice)',
  off_by_ten: 'gets the tens place off by one',
  swapped_digits: 'puts digits in the wrong order',
  forgot_regroup: 'forgets to carry or borrow between ones and tens',
  neighbor_fact: 'mixes up times-table neighbours',
  picked_total: 'picks the whole amount instead of the missing part',
  picked_result: 'picks the answer side instead of the missing number',
  repeated_last: 'repeats the last number in a pattern',
  wrong_step: 'misses the size of the jump in a pattern',
  picked_other: 'picks the smaller number when asked for the bigger (or the reverse)',
  counted_wrong_part: 'counts the plain slices instead of the topped slices',
  part_to_part: 'compares the topped slices to the plain ones instead of to all the slices',
  flipped_fraction: 'flips the top and bottom of a fraction',
  bigger_bottom_bigger: 'thinks a bigger bottom number means a bigger piece',
  added_bottoms: 'adds the bottom numbers when adding fractions',
  hour_minute_swapped: 'mixes up the hour hand and the minute hand',
  wrong_hour: 'reads the wrong hour when the hour hand is between numbers',
  wrong_minute: 'counts the minute hand wrongly',
  picked_divisor: 'gives the number of groups instead of the size of each group',
  coin_value: 'mixes up what a coin is worth',
  counted_coins: 'counts how many coins instead of how much they are worth',
  missed_coin: 'skips a coin when adding',
  forgot_second_step: 'stops after the first step of a two-step problem',
  wrong_operation: 'picks the wrong operation for a word problem',
  wrong_sound: 'mixes up letter sounds',
  wrong_rhyme: 'has trouble hearing rhymes',
  look_alike: 'mixes up words that look alike',
  missing_letter: 'leaves a letter out when spelling',
  extra_letter: 'adds an extra letter when spelling',
  swapped_letters: 'swaps two letters when spelling',
  wrong_letter: 'uses the wrong letter for a sound when spelling',
  wrong_vowel: 'uses the wrong vowel when spelling',
  misread_detail: 'misses a detail stated in the text',
  inference_gap: 'has trouble working out what the text only hints at',
  wrong_count: 'miscounts syllables',
  wrong_meaning: 'mixes up what a word part means',
  wrong_part_of_speech: 'mixes up nouns, verbs and describing words',
  wrong_ending: 'has trouble with plurals or past-tense endings',
  missing_capital: 'forgets capital letters at the start of a sentence or for the word I',
  missing_punctuation: 'forgets the mark at the end of a sentence',
  misconception: 'has a common mix-up about how something in science works',
  wrong_place: 'mixes up where a place is or what its capital is',
  wrong_continent: 'mixes up continents',
  guess: 'guesses without a clear pattern',
};

export function reasonLabel(reason: string): string {
  return REASON_LABELS[reason as MistakeReason] ?? reason.replace(/_/g, ' ');
}
