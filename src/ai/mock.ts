/**
 * Mock AI: used whenever no Supabase project or AI key is configured, so the
 * whole app can be tried without accounts. It answers from the curated
 * content library and simple templates. Its output still goes through the
 * full guarded pipeline (input filter, prompt, output check), exactly like a
 * real model's would.
 */
import { guide, pick } from '../character/persona';
import { cowrite, findFact, facts, type Pick } from '../content/library';
import type { Generate, GenerateArgs } from '../safety/pipeline';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const mockGenerate: Generate = async (args) => {
  await wait(350 + Math.random() * 350);
  const { req } = args;
  switch (req.room) {
    case 'ask':
      return ask(args);
    case 'homework':
      return homework(args);
    case 'story':
      return story(args);
    case 'create':
      return create(args);
    default:
      return `${pick(guide.catchphrases.praiseEffort)}`;
  }
};

function lastChildText({ messages }: GenerateArgs): string {
  for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === 'child') return messages[i].text;
  return '';
}

function ask(args: GenerateArgs): string {
  const { req } = args;
  const ctx = (req.context ?? {}) as { factId?: string };
  const fact = facts.find((f) => f.id === ctx.factId) ?? findFact(lastChildText(args));
  const young = req.band === '4-7';
  switch (req.task) {
    case 'cool_fact':
      return fact ? fact.coolFact : 'A group of flamingos is called a flamboyance!';
    case 'quiz':
      return JSON.stringify({
        questions: (fact ?? facts[0]).quiz.slice(0, 3),
      });
    case 'picture': {
      const f = fact ?? facts[0];
      return JSON.stringify({ title: titleCase(f.id.replace(/-/g, ' ')), scene: f.emoji, caption: young ? `A picture about ${f.topic}!` : `A little scene about ${f.topic}.` });
    }
    case 'story_from': {
      const f = fact ?? facts[0];
      return young
        ? `Once upon a time there was ${f.storySeed}. Every day it wondered and wondered. Then one day it learned the answer: ${firstSentence(f.answer['4-7'])} It smiled a big smile. The end.`
        : `Once there was ${f.storySeed}. It asked everyone in the meadow for answers, but no one quite knew. So it watched, tested and wondered, until it discovered something amazing: ${firstSentence(f.answer['8-12'])} From then on, it shared its discovery with every friend it met.`;
    }
    default:
      if (fact) return fact.answer[req.band];
      return young
        ? `Ooh, what a great question! I do not know that one yet. Let us ask a grown-up or find a library book together. You can ask me about bees, the moon, rainbows or dinosaurs!`
        : `Great question! In practice mode I only know my curated topics, like the sky, bees, dinosaurs, the moon, rainbows, volcanoes, stars and octopuses. A teacher, parent or library book is a great way to find out more!`;
  }
}

// ---------- Homework Helper (Socratic: never states the answer) ----------

interface Problem {
  a: number;
  b: number;
  op: '+' | '-' | '×' | '÷';
}

export function parseProblem(text: string): Problem | null {
  const m = text
    .toLowerCase()
    .match(/(\d+)\s*(\+|plus|add|-|minus|take away|x|\*|×|times|÷|\/|divided by)\s*(\d+)/);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[3]);
  const t = m[2];
  const op: Problem['op'] = ['+', 'plus', 'add'].includes(t)
    ? '+'
    : ['-', 'minus', 'take away'].includes(t)
      ? '-'
      : ['x', '*', '×', 'times'].includes(t)
        ? '×'
        : '÷';
  return { a, b, op };
}

export function solve(p: Problem): number {
  switch (p.op) {
    case '+':
      return p.a + p.b;
    case '-':
      return p.a - p.b;
    case '×':
      return p.a * p.b;
    case '÷':
      return p.b === 0 ? NaN : p.a / p.b;
  }
}

function hint(p: Problem, level: number): string {
  const { a, b } = p;
  const L = Math.min(level, 2);
  const lines: Record<Problem['op'], string[]> = {
    '+': [
      `What if you start at ${a} and count up ${b} more? Try it on your fingers!`,
      `Draw ${a} dots, then ${b} more dots. How many dots are there in all?`,
      `Let's count up together from ${a}: ${a + 1}, ${a + 2}... keep going until you've counted ${b} hops. Where did you land?`,
    ],
    '-': [
      `Imagine ${a} apples, and ${b} get eaten. How could you find how many are left?`,
      `Try a number line: start at ${a} and hop back ${b} times. Where do you land?`,
      `Draw ${a} circles and cross out ${b} of them. Count the circles that are left.`,
    ],
    '×': [
      `${a} × ${b} means ${a} groups of ${b}. Could you draw the groups?`,
      `Try skip-counting by ${b}: ${b}, ${b * 2}... How many skips do you need?`,
      `Break it apart: do you know ${a} × ${Math.max(b - 1, 1)}? What would one more group of ${a} add?`,
    ],
    '÷': [
      `${a} ÷ ${b} means sharing ${a} things into ${b} equal groups. How many go in each group?`,
      `Ask yourself: what number times ${b} makes ${a}?`,
      `Skip-count by ${b} until you reach ${a}. How many skips did that take?`,
    ],
  };
  return lines[p.op][L];
}

function homework(args: GenerateArgs): string {
  const { req } = args;
  const ctx = (req.context ?? {}) as { problem?: string; hintLevel?: number; wantsHint?: boolean };
  const young = req.band === '4-7';
  if (req.task === 'worksheet') {
    return young
      ? `I see your worksheet! In practice mode I cannot really read photos yet. Which problem should we start with? Tell me the first one!`
      : `Thanks for the photo! In practice mode I can't read pictures yet, so tell me the first problem you'd like to work on, and we'll take it step by step.`;
  }
  const text = lastChildText(args);
  const problem = parseProblem(text) ?? (ctx.problem ? parseProblem(ctx.problem) : null);
  const level = ctx.hintLevel ?? 0;

  if (problem) {
    const isNewProblem = !!parseProblem(text);
    const guess = text.match(/^\s*(?:is it\s*|i think\s*(?:it'?s)?\s*)?(-?\d+(?:\.\d+)?)\s*[?!.]*\s*$/i);
    if (!isNewProblem && guess) {
      const correct = Number(guess[1]) === solve(problem);
      return correct
        ? pick([
            'Yes! You figured it out yourself! How did you work it out?',
            'You got it! Your brain did all that work. Can you explain how you found it?',
          ])
        : `Good try! Let's check it together. ${hint(problem, level + 1)}`;
    }
    if (ctx.wantsHint) return hint(problem, level);
    return isNewProblem
      ? `Let's work on this together! ${hint(problem, 0)}`
      : `What do you think the next step is? ${hint(problem, level)}`;
  }

  const lower = text.toLowerCase();
  if (/spell|word|letter|read/.test(lower)) {
    return young
      ? `Let's sound it out together. What sound does the first letter make?`
      : `Let's break the word into chunks. What's the first chunk you hear when you say it slowly?`;
  }
  if (/science|why|how/.test(lower)) {
    return young
      ? `Ooh, good thinking question! What do you already know about it?`
      : `Great question to investigate. What do you already know, and what's your best guess? We can test the guess together.`;
  }
  return pick(
    young
      ? ['What does the question ask you to do? Let us read it slowly together.', 'What is the first little step you could try?']
      : [
          "What is the question really asking? Can you say it in your own words?",
          "What's the first step you'd try? There's no wrong way to start.",
          'Which part feels tricky? Let\'s zoom in on just that part.',
        ],
  );
}

// ---------- Story co-writing ----------

function shortName(label: string): string {
  return label.replace(/^(a|an|the) /, 'the ');
}

function story(args: GenerateArgs): string {
  const { req } = args;
  const ctx = (req.context ?? {}) as {
    hero?: Pick;
    setting?: Pick;
    problem?: Pick;
    page?: number;
    totalPages?: number;
    picks?: string[];
  };
  const hero = ctx.hero ?? cowrite.heroes[0];
  const setting = ctx.setting ?? cowrite.settings[0];
  const problem = ctx.problem ?? cowrite.problems[0];
  const page = ctx.page ?? 0;
  const total = ctx.totalPages ?? 3;
  const name = shortName(hero.label);
  const Name = name[0].toUpperCase() + name.slice(1);
  const last = ctx.picks?.[ctx.picks.length - 1];
  const choices = twoChoices(page);

  if (page === 0) {
    return JSON.stringify({
      page: `Once upon a time, in ${setting.label}, there lived ${hero.label}. One day, ${name} ${problem.label}. "Oh dear," said ${name}. "What should I do?"`,
      choices,
    });
  }
  if (page >= total - 1) {
    const ending = req.bedtime
      ? `${Name} ${problem.fix}. Then, tired and happy, ${name} curled up under the soft night sky and drifted off to sleep. Goodnight.`
      : `${Name} ${problem.fix}. Everyone cheered, and ${name} felt proud for not giving up. The end.`;
    return JSON.stringify({ page: last ? `So ${name} decided to ${last}. ${ending}` : ending, choices: [] });
  }
  const middles = [
    `It was not easy, but ${name} felt a little braver with every step.`,
    `Along the way, a friendly firefly lit up the path.`,
    `${Name} noticed a clue: something sparkly glimmering nearby!`,
    `A gentle breeze whispered, "You can do it!"`,
  ];
  return JSON.stringify({
    page: `${last ? `So ${name} decided to ${last}. ` : ''}${middles[page % middles.length]}`,
    choices,
  });
}

function twoChoices(seed: number): string[] {
  const bank = cowrite.choiceBank;
  const i = (seed * 3) % bank.length;
  return [bank[i], bank[(i + 1 + seed) % bank.length]];
}

// ---------- Create Studio ----------

function create(args: GenerateArgs): string {
  const { req } = args;
  const ctx = (req.context ?? {}) as { description?: string; colors?: string[] };
  const about = (ctx.description || lastChildText(args) || 'a happy little drawing').trim();
  const subject = about.replace(/^(it'?s|this is|i drew|my drawing is)\s+/i, '').replace(/[.!?]+$/, '');
  const colorWords = (ctx.colors ?? []).slice(0, 2).join(' and ') || 'bright';
  switch (req.task) {
    case 'creature': {
      const syllables = ['Glim', 'Puff', 'Bram', 'Zoo', 'Fen', 'Tilly', 'Mossy', 'Wum', 'Bix'];
      const nm = pick(syllables) + pick(['ble', 'kin', 'wing', 'paw', 'drop', 'bean']);
      return JSON.stringify({
        name: nm,
        home: pick(['a hollow log', 'a cloud nest', 'under a mushroom', 'a puddle castle']),
        power: `can glow ${colorWords} when it feels happy`,
        favoriteFood: pick(['blueberry pancakes', 'moonbeam soup', 'crunchy leaves', 'dewdrop jelly']),
        friendlyFact: `${nm} was inspired by ${subject}, and loves making new friends.`,
      });
    }
    case 'song':
      return [
        `Oh ${subject}, so ${colorWords} and bright,`,
        `You dance in the day and you twinkle at night,`,
        `With a hop and a skip and a wiggle or two,`,
        `I drew you with love, and you're special, it's true!`,
      ].join('\n');
    default:
      return `Once upon a time there was ${subject}. It was ${colorWords} and full of wonder. One morning it set off to explore Bloomly Hollow, where it met a giggling stream and a sleepy snail. They spent the day finding shapes in the clouds. When the sun set, ${subject} went home happy, knowing it had made two new friends.`;
  }
}

function firstSentence(t: string): string {
  const m = t.match(/^.*?[.!?](\s|$)/);
  return (m ? m[0] : t).trim();
}

function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}
