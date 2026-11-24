# Bloomly Kids

A kids' AI learning app (ages 4–12) built with Expo, so one codebase covers iOS, Android, tablets and the web preview. A friendly guide, **Bloom** (a placeholder for the real Bloomly Hollow character), leads the child through six rooms. Safety is the foundation, built in from the start.

| Room | What the child does |
| --- | --- |
| 💭 **Ask Anything** | Asks questions by voice and gets short answers tuned to their age, then a "Wanna know something cool?" follow-up. Any answer can become a picture, a mini-quiz (a star at 3/3) or a story. |
| ✏️ **Homework Helper** | Socratic coaching in five steps (Understand, Plan, Try, Check, Explain) that never gives the answer. Covers math, grammar (parts of speech, plurals, past tense, capitals and end marks), science (eight curated topics), geography (capitals and continents) and spelling. It checks the child's own answer and names the exact slip ("I see you added, but the sign is −"). Three hint levels coach the strategy, never the answer, and after repeated tries it suggests a grown-up. The child can still snap a worksheet. Parents see struggle areas (ideas, hint and slip counts), never the conversation. |
| 🧮 **Math Gym** | Thirteen topics, from counting to times tables, fractions, time, money and word problems, with levels 1–5 and a separate list for ages 4–7 and 8–12. Difficulty is effort-based: it moves up after a steady run of first-try successes, drops only after repeated misses, and mixes in easier scaffold questions and review of old topics. Every wrong choice names the exact slip, hints come in three levels, and there are visual manipulatives (blocks, number lines, array grids, a clock, coins, fraction bars). Points reward trying again and using hints, never speed, and there is no timer. |
| 🔤 **Reading & Spelling** | Phonics and word parts, sight words, spelling (letter tiles for 4–7, typing for 8–12) and short reading passages with read-along highlighting. All content is curated and bundled (`src/content/reading.json`). Parents see each skill's level, the most common slip and the words worth practising together. |
| 📖 **Story Time** | Read-along word highlighting. Co-writing a story by picking a hero, a setting and a problem. Bedtime mode has a slow, calm voice, a dimmed screen, one story and then goodnight, with no "one more" hooks. |
| 🎨 **Create Studio** | Draw, then turn the drawing into a story, a creature or a song. Creations go to a private gallery that only a parent can share. |
| 🛟 **Life Skills & Safety** | "What do you do if…" scenarios. A practice emergency phone that cannot call anyone. A game to learn a parent's phone number and the home address (stored on the device only). Handwashing, brushing teeth, crossing the street, kitchen safety, and naming feelings with calm-down tools. |

**Fun touches.** Bloom bobs, blinks and giggles when tapped, the home screen is a sunny meadow, and the text uses Baloo 2, a rounded font that is easy for early readers. Petal confetti marks finishing things, phones give a gentle buzz, and a sticker book collects 17 stickers. Every sticker is for trying, finishing or being brave. None are for speed, time spent or coming back daily, none can be lost, and nothing can be bought. Bedtime stays calm (a quiet sticker, no confetti), and all motion stops when the device asks for reduced motion.

## Quick start (practice mode, no accounts)

```bash
npm install
npx expo start          # press w for the web preview, or scan the QR code with Expo Go
```

With no environment variables set, the app runs in **practice mode**:
- a built-in mock AI answers from the curated content library;
- the full guardrail pipeline still runs on every message;
- nothing leaves the device.

First launch walks a grown-up through a grown-up check, the privacy notice and consent, a 4-digit PIN, and a nickname and age band.

Voice input uses `expo-speech-recognition`:
- **Web:** works in browsers with the Web Speech API (Chrome, Edge).
- **Native:** needs a development build (`npx expo run:android` / `run:ios` or `eas build --profile development`).

Expo Go has no speech recognizer module, so the app falls back to typing there. Text-to-speech works everywhere.

Bloom uses the most natural, human-sounding voice on the device at its own pitch. Neural voices come first: Edge's "Online (Natural)" voices (including Ana, a young voice), Apple's Premium and Enhanced voices, and Google's voices. Old robotic voices come last. In Grown-ups → Settings a parent picks girl or boy and can choose any of the natural voices, with a sample. If a device only has basic voices, the app explains how to add natural ones. For one consistent, studio-quality voice on every device, a cloud text-to-speech voice can be added later through the Edge Function (a paid provider choice).

```bash
npm test                # guardrail, Math Gym and safety-boundary unit tests
npm run typecheck
```

## Architecture

```
src/
  app/                 Expo Router screens: home, onboarding, resting, rooms/*, parent/
  character/           THE GUIDE: persona.ts (name, voice, catchphrases) + BloomFace.tsx (look)
  safety/              Guardrails, shared with the Edge Function
    inputFilter.ts       layer 1: redirects, personal-info detection, redaction
    disclosure.ts        "someone hurts me" / "I want to hurt myself" / danger
    helplines.ts         child helplines per region
    prompts.ts           layer 2: strict system prompt per room and age band
    outputCheck.ts       layer 3: links, unsafe words, personal-info asks, secrecy, homework answers, length
    pipeline.ts          runGuardedTurn: filter -> prompt -> model -> check
    ageBands.ts          4–7 and 8–12: vocabulary, content rules, features
  content/             Curated library (JSON): facts, stories, co-write parts, safety scenarios, routines, feelings
  ai/                  client.ts (mock or cloud) and mock.ts
  lib/                 supabase client, sync, secure storage, voice, Math Gym generator
supabase/
  migrations/          Schema + row-level security
  functions/kid-chat   Runs the guardrail pipeline around the model call (the AI key lives only here)
  functions/delete-account
  functions/_shared    Generated copy of src/safety + persona (npm run sync:edge)
```

**Layered guardrails.**
1. The input filter runs before anything reaches a model.
2. The model runs under a strict system prompt for the room and the age band.
3. Every output is checked before the child sees or hears it. Unsafe output is replaced with a calm fallback line.

The model gets no web browsing and no tools. The same `runGuardedTurn` runs on the device and again in the Edge Function, so a modified app can't skip it. A test fails if the server copy drifts from `src/safety`.

**Curated content.** Stories, facts and safety scenarios are written in advance in `src/content`. The AI personalizes them rather than inventing new material, and curated context is itself re-checked before it reaches a prompt. Life Skills uses no AI at all.

**Redirects.** Violence, adult topics, profanity, rule-breaking attempts and personal information get a gentle redirect. Redirects the parent cares about are recorded as **flagged moments**, with private details removed (this can be turned off in Settings).

**Disclosures.** If a child says they are being hurt, want to hurt themselves or are in danger:
- the reply is a fixed, warm message written in advance, so it never depends on the model and nothing is sent to it;
- it says it is not the child's fault, encourages telling a trusted adult (and to keep telling until someone helps), and shows a child helpline plus the emergency number;
- disclosures are **never** sent only to the parent and are not shown in the parent dashboard, because the parent may be the problem.

**No ads, no purchases, no social features.** Nothing in the app sells to the child or connects them to other people.

**Data minimization.**
- A child is a nickname and an age band.
- Progress is summaries only.
- Drawings stay on the device.
- The family phone number and address live in device secure storage, and tests check they are never imported by the AI, safety or sync code.
- Worksheet photos are sent once and not stored.
- Cloud progress and flags are purged after a year (`purge_old_records`).
- **Delete all data** in Privacy wipes the device and, if signed in, deletes the parent account and every cloud row by cascade.

## Environment variables

Copy `.env.example` to `.env`.

| Variable | Where | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | app | Supabase project URL. Empty means practice mode. |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | app | Public anon key (row-level security protects the data). |
| `EXPO_PUBLIC_FORCE_MOCK_AI` | app | `1` forces the mock AI even with Supabase set. |
| `AI_API_URL`, `AI_API_KEY`, `AI_MODEL` | Edge Function secrets | Any OpenAI-compatible chat-completions provider. Never put these in the app. |
| `MODERATION_URL`, `MODERATION_KEY` | Edge Function secrets | Optional extra moderation endpoint. |
| `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` | Edge Function secrets | Azure AI Speech resource for the studio voice (e.g. region `eastus`). |

## Turning on the cloud (later)

No Supabase project or AI provider has been set up yet. Both cost money and need the product owner's decision.

```bash
supabase link --project-ref <ref>
supabase db push
supabase functions deploy kid-chat
supabase functions deploy delete-account
supabase functions deploy speak
supabase secrets set AZURE_SPEECH_KEY=... AZURE_SPEECH_REGION=eastus
supabase secrets set AI_API_URL=... AI_API_KEY=... AI_MODEL=...
```

Then set the two `EXPO_PUBLIC_` variables. Parents create an account at consent time or in Grown-ups → Settings. While a parent is signed in, the AI requests go through `kid-chat`, and progress summaries and flagged moments sync.

## Phone build (human voice on iOS and Android)

On phones the human voice runs on the device with [react-native-executorch](https://www.npmjs.com/package/react-native-executorch) (Kokoro, MIT) and plays through react-native-audio-api. It is offline and private once the model is downloaded, and it reports when each word is spoken, so Story Time highlights words exactly. **It is written and builds, but has never been run on a real phone or emulator.**

What it needs:
- **A development build.** Expo Go cannot run it (it has custom native code). In Expo Go the app still works and uses the device voice.
- iOS 17+ or Android 13+ (the app config already sets iOS 17.0 and Android minSdk 26), and the New Architecture (the default in Expo SDK 58).
- The library's native files, which npm skipped on install. Approve and fetch them once (only the text-to-speech parts are downloaded, set in `package.json`):

```bash
npm install-scripts approve react-native-executorch
npm install
```

Then build and run a development build, either locally (needs Xcode on a Mac, or Android Studio) or in the cloud with EAS (needs an Expo account, which has not been created):

```bash
npx expo prebuild
npx expo run:android
npx expo run:ios
npx expo start --dev-client
```

In Settings → Bloom's voice, turn on **Human voice**. The first time it downloads the model (a few hundred MB, use Wi-Fi). The phone engine has three voices (Heart, Sarah and Michael) and supports the same "Younger sound" setting. Metro picks `kokoroNative.native.ts` on phones and a stub on the web, so the web build never loads the native libraries.

## Open TODOs before launch

Search the code for `TODO(` to find each one in place.

- [ ] **Legal review (COPPA).**
  - The FTC updated the COPPA Rule recently.
  - A lawyer must review the privacy notice (`src/content/privacyNotice.ts`), the consent method (`src/app/onboarding.tsx`, `src/components/parentGate.tsx`), retention, and the deletion flow.
  - The current grown-up check plus an email account is *not* established as verifiable parental consent. Pick a method, such as a card check, a signed form, an ID check or a video call.
- [ ] **Educator review of learning content.** A teacher should review the curated learning material before launch: the Reading and Spelling lists and passages (`src/content/reading.json`), the Math Gym topics, hints and level ramps (`src/lib/mathGen.ts`), and the Homework Helper's science cards, geography clues and grammar word lists (`src/content/homework.json`, `src/lib/homeworkCoach.ts`). Check reading levels, spellings, facts, and that no hint gives the answer away. The code tests catch answer leaks and unsafe wording, but not teaching quality.
- [ ] **Child-welfare review.**
  - A qualified child-welfare professional must review the disclosure flow: the patterns and replies in `src/safety/disclosure.ts`, the helplines in `src/safety/helplines.ts`, and the decision to keep disclosures out of the parent dashboard.
  - A child-safety educator should review the scenarios in `src/content/lifeSkills.json`.
  - Helpline numbers must be re-verified for every launch region.
- [ ] **The real character.** Replace `src/character/persona.ts` (name, personality, voice, catchphrases) and `src/character/BloomFace.tsx` (look) with the real Bloomly Hollow character, then run `npm run sync:edge`.
- [ ] **Real keys.**
  - Choose the AI provider (a paid decision) and create the Supabase project.
  - Set the secrets above.
  - Adapt `moderate()` in `kid-chat` to the chosen moderation API.
  - Add per-parent rate limiting.
- [ ] **Studio voice (Azure).** Create an Azure AI Speech resource (about $15 per million characters, with a free monthly allowance; check Azure's pricing page), set the two secrets and deploy `speak`. Then a signed-in parent can switch the studio voice on in Settings (young voice Ana, Maisie, and natural adult voices). Notes: the audio has no word timings, so Story Time highlighting uses its estimated timer with the studio voice (word-exact highlighting needs Azure's streaming SDK); only Bloom's reply text is sent to Azure, never the child's words; add per-parent rate limiting and consider caching audio for fixed text such as stories and greetings.
- [ ] **Human voice (Kokoro, web prototype, untested).** `src/lib/kokoroWeb.ts` can run the open Kokoro-82M voice in the browser (Settings → Bloom's voice → Human voice, off by default). The model download was confirmed to complete in a browser on 2026-11-08 (reported by the product owner); how it sounds is still being judged, and the automated checks have not run it. The library and runtime are pinned npm packages copied into `public/` by `scripts/copy-voice-assets.js` (no CDN, no Metro bundling: bundling onnxruntime breaks the Metro build), and only the model weights come from Hugging Face. The model weights can be self-hosted too: run `npm run fetch:voice-model` (about 95 MB, gitignored) to copy them into `public/kokoro-model`, and the app uses those first and falls back to Hugging Face if they are missing. Still to do before relying on it: listen to every voice, and run the phone runtime on a real device (see Phone build above). Phones need a different runtime (react-native-executorch or onnxruntime-react-native in a development build). Kokoro has no child voices.
- [ ] **Bloom's custom voice.** See [docs/bloom-voice-brief.md](docs/bloom-voice-brief.md): the voice described in words, prompts for voice-design tools, a 20-line audition script, a scorecard, and a production plan. Nothing has been generated or recorded yet; the open questions are listed there.
- [ ] **Young kid voices.** Real child voices barely exist: Azure's Ana (US) and Maisie (UK), both girls, which Microsoft Edge also lists as Natural device voices. There is no open child text-to-speech model worth using, and no child boy voice in the common libraries. Settings has a gentle "Younger sound" lift (up to 20% higher pitch) for the human and device voices, and lists real kid voices found on the device. A custom child voice would need recordings from a consenting child with a parent's written permission, which is a legal and ethical decision, not a technical one.
- [ ] **Image generation.** "Make a picture" currently builds a scene from curated emoji. A real image model needs a prompt word-filter plus an image safety check behind the Edge Function.
- [ ] **Settings sync.** Parent dashboard settings are stored on the device. The `child_settings` table exists, and `kid-chat` already applies cloud blocked topics, but the dashboard does not write to it yet.
- [ ] **Push notifications.** Flagged moments currently appear in the dashboard. Optional push alerts to the parent are not built.
- [ ] **Web is a preview only.** On web, secure storage falls back to `localStorage`. Ship on iOS and Android.
