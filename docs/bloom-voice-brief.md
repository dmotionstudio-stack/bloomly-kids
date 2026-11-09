# Bloom voice brief

How to create, choose and produce Bloom's custom voice. Everything here is a working draft. **Nothing in it has been generated, recorded or paid for yet.**

Bloom is a *placeholder* for the real Bloomly Hollow character (see `src/character/persona.ts`). If the real character already has a voice, skip to "Route B: a voice actor".

## 1. Principles

1. **Bloom is a fictional forest sprite, not a child.** The voice never needs to come from a real child, and we will not record, clone or imitate a real child's voice.
2. **A designed voice or a consenting adult.** The voice comes either from an AI-designed voice that belongs to no real person, or from an adult voice actor who has given written consent.
3. **Warm, clear, never scary.** Every line must be easy for a 4-year-old to understand and soothing for a worried child.
4. **One voice everywhere.** Fixed lines are pre-recorded or pre-generated once, so Bloom sounds identical on every device. Only live AI answers need live synthesis.
5. **No pressure.** No rushing, no cliffhanger tone, no "one more!" energy (this matches the app's no-hooks rule).

## 2. The voice, in words

> A gentle, curious forest sprite. Young and bright, but not squeaky or cartoonish. Warm, friendly and calm, like a kind older sibling or favorite aunt who loves nature. Smiles while speaking. Clear and slightly slow, with natural pauses, light playful lifts on questions, and a soft, steady tone when someone feels worried. Never sarcastic, never loud, never babyish, never robotic.

| Trait | Target |
|---|---|
| Apparent age | Late teens to early twenties; youthful but not a child |
| Pitch | Mid to slightly high; natural, not pitch-shifted |
| Pace | About 130-150 words per minute; slower for ages 4-7 (about 110-120); about 90-100 at bedtime |
| Energy | Warm and bright by default; gentle for feelings and safety; hushed for bedtime |
| Accent | Neutral, clear General American (a UK variant is optional later) |
| Gender | Open decision: girl, boy, or neutral sprite (see section 8) |

## 3. Tones Bloom needs

| Tone | Used for | How it should sound |
|---|---|---|
| **Bright** | Greetings, "Wanna know something cool?", praise | Smiling, a little lift |
| **Curious** | Questions, quizzes, "what happens next?" | Playful rising intonation |
| **Proud** | Celebrations, sticker earned | Warm delight, not a shout |
| **Caring** | Mistakes, scary scenarios, feelings | Soft, slower, reassuring |
| **Calm** | Breathing tools, resting screen | Slow, even, quiet |
| **Bedtime** | Bedtime stories, goodnight | Hushed, slow, sleepy, falling intonation |
| **Serious-kind** | Safety steps, helpline replies | Steady, clear, never frightening |

## 4. Text prompts for voice-design tools

Use the same description in every tool, then compare. Add or remove the gender line depending on the decision in section 8.

**Core prompt (copy as is):**
> A warm, gentle, youthful voice of a friendly forest sprite character for a children's learning app. Bright and kind, with a natural smile in the voice. Clear articulation, moderate pace, soft playful intonation. Sounds like a caring older sibling reading to a child. Not squeaky, not cartoonish, not robotic, not sarcastic.

**Variations to generate for comparison:**
1. Core prompt + "female, early twenties."
2. Core prompt + "male, early twenties."
3. Core prompt + "androgynous, light and airy, a little magical."
4. Core prompt, slower and softer: "…speaking slowly and softly, as at bedtime."

Tool notes (verify current terms before use):
- **Qwen3-TTS VoiceDesign** (open, Apache-2.0, needs a GPU): takes the description as an instruction. Design the voice once, keep the best sample as the reference, then use that reference to keep the voice consistent.
- **ElevenLabs Voice Design** (paid): returns three candidate voices per prompt; save the chosen one before generating custom text. Check commercial-use terms for your plan.
- **Parler-TTS** (open, Apache-2.0): description-driven, simpler and less consistent. Good as a free baseline.

## 5. Audition script

Record or generate **all** of these in each candidate voice. They cover every tone and the hardest words. Read each as written.

**Bright**
1. "Hello, little explorer! Where shall we wander today?"
2. "Hi hi! My leaves are wiggling. I am so happy you are here!"
3. "Wanna know something cool?"

**Curious**
4. "Ooh, good one! What do you think happens next?"
5. "Why is the sky blue? Let me listen to the leaves... I know!"

**Proud**
6. "You kept trying. That is how seeds grow!"
7. "You earned the Safety Star sticker! I am so proud of you."

**Caring**
8. "Good try! Mistakes help our brains grow. Let's look at it together."
9. "It's okay to feel scared. All feelings are okay. Let's breathe together."

**Calm**
10. "Smell the flower: breathe in slowly. Now blow out the candle. Nice and slow."
11. "Bloom is resting now, and so can you. Ask a grown-up if you want more time."

**Bedtime** (hushed, slow)
12. "The fireflies are getting sleepy. Time to rest."
13. "Snuggle in. The forest is quiet now. Goodnight, friend."

**Serious-kind (safety)**
14. "If you are lost in a store, stop, stay where you are, and ask a worker with a name tag."
15. "Thank you for telling me. It is not your fault. Please tell a grown-up you trust."
16. "If anyone is in danger right now, call the emergency number. Nine one one."

**Hard words and names**
17. "Welcome back to Bloomly Hollow, friend!" (*Bloomly* = BLOOM-lee)
18. "A photosynthesis story about sunlight, chlorophyll and a very patient seed."
19. "Twelve plus five equals seventeen. One half, one third, one quarter."

**Long read-along (about 25 seconds; pacing and breath)**
20. "When the forest grew quiet, Hazel the hedgehog looked for a cozy place to sleep. The leaves were too crunchy. The rocks were too cold. Then she found a patch of moss, soft and green, glowing under the moon."

## 6. Scorecard

Score each candidate voice from 1 (poor) to 5 (excellent). Have at least **two parents and, where appropriate, a few children** listen, and note what they say.

| Question | Score |
|---|---|
| Sounds like a person, not a machine | |
| Warm and friendly without being babyish | |
| Easy for a 4-year-old to understand | |
| Calm and reassuring on lines 9, 11 and 15 | |
| Hushed and sleepy on lines 12, 13 and 20 | |
| Not scary on lines 14-16 | |
| Consistent from line to line (same "person") | |
| Names and numbers pronounced correctly (17-19) | |
| Fits the Bloomly Hollow look and feel | |
| **Total (max 45)** | |

**Reject a voice immediately if** it sounds sarcastic, mocking, flirtatious, sad, scary, or like a specific real person or celebrity.

**Note for kid listeners:** ask open questions ("How did this voice make you feel?"). Do not push for a favorite, and never share a child's reactions with a name attached.

## 7. Production plan

**Route A (designed voice) + Route C (pre-made audio): recommended start**
1. Generate the four prompt variations in section 4 and run the audition script in the best two or three.
2. Score them (section 6), choose one, and keep the reference sample and exact prompt in version control.
3. Pre-generate the fixed lines below with the chosen voice, as 24 kHz mono audio, loudness about -16 LUFS, with no background noise.
4. Ship them as bundled audio keyed by content id, and fall back to the device voice for anything not pre-made.

**How much fixed content there is today** (from `src/content`):

| Content | Items | Words |
|---|---|---|
| Stories (read-along) | 5 stories, 31 pages | about 410 |
| Ask Anything facts, both age bands, plus "cool fact" lines | 12 facts, 36 lines | about 1,080 |
| Life Skills scenarios (prompts, feedback, key steps) | 7 scenarios, 32 lines | about 460 |
| Habits (steps and tips) | 4 habits, 34 lines | about 155 |
| Bloom's catchphrases | about 20 lines | about 250 |
| **Total** | **about 150 lines** | **about 2,350 words, roughly 16 minutes of audio** |

That is a small amount of audio, which keeps cost and effort low. It also means the voice can be recorded by an actor in a day if Route B is chosen. Re-generate or re-record whenever the text changes; a script can check that each line's audio matches its current text.

**Route B (voice actor, if the real character has one)**
1. Confirm who performs the Bloomly Hollow characters and whether they would voice the app.
2. Get **written consent** that covers: the app, AI cloning or pre-recording, how long it can be used, what happens if they leave, and payment. Have a lawyer review it.
3. Record the audition script and the fixed lines as clean studio audio (WAV, 48 kHz, quiet room).
4. Either ship the recordings for fixed lines, or train a consented clone for live lines (Chatterbox is open, MIT licensed and self-hosted; ElevenLabs and Azure Custom Neural Voice need their own approval and consent steps).

## 8. Decisions needed

| # | Question | Notes |
|---|---|---|
| 1 | Do the Bloomly Hollow characters already have voices, and who performs them? | Decides between Route A and B |
| 2 | Should Bloom sound like a girl, a boy, or a neutral sprite? | The app also lets parents choose a girl or boy device voice |
| 3 | Budget: free and open only, or paid tools / GPU rental? | Open tools need a GPU server for live voice |
| 4 | Live voice or pre-made only? | Pre-made covers fixed content; live AI answers need synthesis |
| 5 | Accents and languages beyond US English? | The audition script would need translating |

## 9. Safety and legal notes

- Do **not** clone or imitate any real person without their written consent, and never a child.
- The voice must never claim to be a human, a teacher or a friend who can meet the child. Bloom is a guide character.
- Keep the disclosure and helpline lines (15, 16) in a steady, kind tone and have the child-welfare reviewer listen to them, not only read them.
- Check each tool's current license and terms for commercial use in a children's product before paying or shipping. These notes come from public pages and may be out of date.
- A lawyer should review the voice-actor agreement and the privacy notice if a cloud voice service is used (see the legal-review item in the README).

## 10. Decision log

Fill in as choices are made.

| Date | Decision | Why |
|---|---|---|
| | | |
