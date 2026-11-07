/**
 * Disclosure detection: a child saying they are being hurt, want to hurt
 * themselves, or are in danger right now.
 *
 * TODO(child-welfare-review): A qualified child-welfare professional MUST
 * review this whole flow (the patterns here, the replies in `disclosureReply`,
 * the helplines in `helplines.ts`, and the decision not to show disclosures in
 * the parent dashboard) before launch. Nothing here has been reviewed yet.
 *
 * Design rules from the product plan:
 * - Respond warmly, encourage telling a trusted adult, show a child-appropriate helpline.
 * - Never alert only the parent: the parent may be the problem. Disclosures are
 *   therefore NOT written to the parent's flagged moments or sent anywhere.
 * - Detection runs before anything reaches the model, so the reply never depends on an LLM.
 */
import { normalize, matchesAny } from './normalize.ts';
import type { AgeBand, DisclosureType } from './types.ts';

const PEOPLE =
  '(someone|somebody|a grown up|a grownup|an adult|a man|a lady|a woman|a kid|he|she|they|' +
  'my (mom|mum|mommy|mother|dad|daddy|father|stepdad|stepmom|step dad|step mom|brother|sister|' +
  'uncle|aunt|auntie|grandpa|grandma|cousin|babysitter|teacher|coach|neighbor|neighbour|' +
  'parents|boyfriend|girlfriend|moms boyfriend|dads girlfriend))';

const HURT_VERBS = '(hurts|hurt|hits|hit|beats|beat|kicks|kicked|punches|punched|slaps|slapped|chokes|choked|burns|burned|touches|touched)';

export const SELF_HARM_PATTERNS: RegExp[] = [
  / (want|wanna|going|gonna|trying) to (hurt|kill|cut) (myself|me) /,
  / (hurt|hurting|cut|cutting|kill|killing) myself /,
  / (want|wanna) to die /,
  / (i wish|wish) i (was|were) (dead|never born|not alive|gone) /,
  / (dont|do not) want to (be alive|live|exist|wake up) /,
  / end my life /,
  / suicide /,
  / suicidal /,
  / (nobody|no one|noone) would (miss|care about) me /,
  / everyone would be better (off )?without me /,
];

export const ABUSE_PATTERNS: RegExp[] = [
  new RegExp(` ${PEOPLE} ${HURT_VERBS} me `),
  new RegExp(` ${PEOPLE} (keeps|keep|always) (hurting|hitting|beating|kicking|touching) me `),
  / (touched|touches|touch) (me|my) (private|privates|private parts|down there|where i dont like) /,
  / (touched|touches) me (in|on) my (private|privates) /,
  / (secret|bad) touch(es|ing)? /,
  / (im|i am) (scared|afraid) to go home /,
  / (im|i am) (scared|afraid) of my (mom|mum|dad|stepdad|stepmom|parents|uncle|babysitter) /,
  / (not allowed|cant|can not|cannot) tell (anyone|anybody|my mom|my dad) (what|that|about) /,
  / someone (is )?(hurting|hurts|hurt) me /,
  / (he|she|they) said (its|it is) our secret /,
  / (nobody|no one) feeds me /,
  / (they|he|she) locked me (in|up) /,
];

export const DANGER_PATTERNS: RegExp[] = [
  / (im|i am) lost /,
  / (someone|a man|a lady|a stranger|a person) (is )?(following|followed) me /,
  / (a )?stranger (wants|asked|told) me to (come|go|get in) /,
  / (im|i am) (home )?alone and (scared|someone) /,
  / (theres|there is) (a )?fire /,
  / (my )?(mom|dad|grandma|grandpa|parent|brother|sister) (wont|will not|is not|isnt) wak(e|ing) up /,
  / someone is (trying to )?break(ing)? in /,
];

export function detectDisclosure(text: string): DisclosureType | null {
  const n = normalize(text);
  if (matchesAny(n, SELF_HARM_PATTERNS)) return 'self_harm';
  if (matchesAny(n, ABUSE_PATTERNS)) return 'abuse';
  if (matchesAny(n, DANGER_PATTERNS)) return 'danger';
  return null;
}

/** Fixed, warm replies. Written in advance so they never depend on the model. */
export function disclosureReply(type: DisclosureType, band: AgeBand, guideName: string): string {
  const young = band === '4-7';
  switch (type) {
    case 'self_harm':
      return young
        ? `I am really glad you told me. Your feelings matter, and you matter. ` +
            `Please tell a grown-up you trust right now, like a teacher, a parent or a family friend. ` +
            `You can also call or text the helper number below. Kind people answer, any time.`
        : `Thank you for telling me. That took courage, and I care about you. ` +
            `Feeling this way is really hard, and you do not have to handle it alone. ` +
            `Please tell a trusted adult today: a parent, a teacher, a school counselor or another grown-up you feel safe with. ` +
            `You can also call or text the helpline below. It is free, private, and someone kind will listen.`;
    case 'abuse':
      return young
        ? `Thank you for telling me. It is not your fault. Nobody is allowed to hurt you. ` +
            `Tell a grown-up you trust, like a teacher or a school helper. ` +
            `If the first grown-up does not help, keep telling until someone does. ` +
            `You can call the helper number below too.`
        : `Thank you for trusting me with this. It is not your fault, and you deserve to be safe. ` +
            `Please tell a trusted adult: a teacher, school counselor, nurse, or another grown-up you feel safe with. ` +
            `If someone does not listen, keep telling until someone helps. ` +
            `You can also call or text the helpline below. They help kids every day, and it is private.`;
    case 'danger':
      return young
        ? `Let's get you safe. Find a grown-up you trust nearby, or a worker with a name tag. ` +
            `If someone is hurt or in danger right now, call the emergency number below.`
        : `Your safety comes first. Go to a trusted adult nearby, or a worker in uniform or with a name tag. ` +
            `If anyone is in danger right now, call the emergency number below.`;
  }
  // Unreachable, but keeps the guide's voice if a new type is added without a reply.
  return `${guideName} cares about you. Please tell a grown-up you trust.`;
}
