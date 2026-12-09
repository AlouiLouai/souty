<div align="center">

# Souty · صوتي

**A sign-language bridge for Deaf and hard-of-hearing Tunisians, built to run entirely on the phone.**

Sign to the camera and Souty speaks in Tunisian Arabic (Derja).
Speak to the phone and a signing avatar answers in Tunisian Sign Language.

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=000)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=fff)
![PWA](https://img.shields.io/badge/PWA-offline--first-5A0FC8)
![On-device AI](https://img.shields.io/badge/AI-on--device-2A1846)

</div>

---

## Contents

1. [Overview](#overview)
2. [Features](#features)
3. [How it works](#how-it-works)
4. [Getting started](#getting-started)
5. [Project structure](#project-structure)
6. [Recognition pipeline](#recognition-pipeline)
7. [The sign model](#the-sign-model)
8. [Vocabulary, voice and the signing avatar](#vocabulary-voice-and-the-signing-avatar)
9. [Privacy and offline use](#privacy-and-offline-use)
10. [Accessibility](#accessibility)
11. [Quality: tests and CI](#quality-tests-and-ci)
12. [Configuration and deployment](#configuration-and-deployment)
13. [Known limits](#known-limits)
14. [Credits](#credits)

---

## Overview

Souty ("my voice") is a mobile-first Progressive Web App made for a concrete
situation: a Deaf citizen at the counter of a social-affairs office, asking
for a disability card and financial aid, and the clerk who answers.

- **Sign → voice.** The citizen signs to the phone's camera. Each sign is
  recognised on the device, the words build a sentence, and the sentence is
  spoken in a recorded Tunisian voice.
- **Voice → sign.** The clerk speaks. The words are matched to known signs
  and shown as pictures, and the clerk's full sentences are signed by an
  animated avatar.

Recognition runs **on the phone**: no server, no account, and the app works
**offline** once installed. Camera images never leave the device.

Built for the Social Tech Challenge 2026, with a sign-language recording
provided by the Ministry of Social Affairs.

## Features

| Entry point | What it does | Main code |
|---|---|---|
| **Conversation** (camera + microphone, the large central button) | Signs become words, words a sentence; the two citizen sentences are spoken in a recorded voice. One button switches to the microphone (voice → sign) and back, so two people take turns without leaving the screen | `components/GestureScanner.tsx`, `ScannerWorkspace.tsx`, `TranslationPanel.tsx`, `components/listen/` |
| **Sign check** (book with a check mark) | Every sign of the four sentences, two per row, each performed in a loop by the avatar. Users vote whether the word is right (green) or wrong (red), and the card swipes away. Words that enough users agree on receive a blue mark | `components/SignGuide.tsx`, `components/VoteButtons.tsx` |
| **Children's lessons** (turning coin) | The signed alphabet and the days of the week, one sign per screen, performed close-up by the avatar. No sound, and the camera is never opened | `components/KidsLearn.tsx`, `lib/kidsLessons.ts` |

### The four sentences

| | Who | Sentence |
|---|---|---|
| S1 | Citizen (signs) | عسلامة، أنا حجّام، عندي بطاقة إعاقة، فمّا مساعدة مالية؟ |
| S2 | Clerk (speaks) | نعم، جيب مطلب كتابي، نسخة من بطاقة التعريف، شهادة تكوين، عقد كراء. |
| S3 | Citizen (signs) | وقتاش نرجعلك؟ |
| S4 | Clerk (speaks) | حضّر الملف وارجعلي. |

## How it works

```mermaid
flowchart LR
    subgraph Phone["On the phone: nothing leaves it"]
        CAM[Camera] --> MP[MediaPipe<br/>hand landmarks]
        MP --> FEAT[Features<br/>32-frame window]
        FEAT --> NET[SignNet<br/>in a Web Worker]
        NET --> DEC[Decoder] --> SENT[Sentence] --> VOICE[Recorded<br/>Tunisian voice]
        MIC[Microphone] --> STT[Browser speech<br/>recognition]
        STT --> MATCH[Words to signs] --> AV[Signing avatar]
    end
```

## Getting started

### Requirements

- **Node.js 22** (see `.nvmrc`)
- **pnpm 10** (`corepack enable` installs the version pinned in `package.json`)

### Run locally

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

The model files and the MediaPipe runtime are committed, so there is nothing
else to download.

### Commands (from the repository root)

| Command | Purpose |
|---|---|
| `pnpm dev` | Start the app in development mode |
| `pnpm build` | Production build |
| `pnpm check` | Lint, typecheck and run every test suite |
| `pnpm --filter @souty/pwa start` | Serve the production build (the service worker is active only here) |
| `pnpm --filter @souty/sign-model test` | Run a single package's tests |

> On a fresh clone, run `pnpm build` once before `pnpm check`: the build
> generates the route types the app's typecheck relies on. CI does the same.

### Testing on a phone

The camera requires a secure origin. `localhost` works on the computer; for
a phone on the same network, expose the dev server through an HTTPS tunnel,
for example `npx localtunnel --port 3000`.

## Project structure

A pnpm workspace with one app and four shared packages.

```
apps/
  pwa/                     The Progressive Web App (Next.js 15, React 19, Tailwind CSS)
    app/                   Routes, web manifest, error pages, the votes API route
    components/            Screens, the camera scanner, the avatar, pictograms
    hooks/                 Speech, sentence state, votes, speech recognition
    lib/                   Recognition wiring, overlay drawing, voice, avatar, lessons
    public/models/         The shipped model files
    public/wasm/           MediaPipe runtime (self-hosted)
    public/avatar/         Avatar motion data
    public/audio/          Recorded voice clips
    scripts/               Voice clip tooling
packages/
  sign-model/              @souty/sign-model: runs the sign model in plain TypeScript
  vocabulary/              @souty/vocabulary: the signs, single source of truth (label → word)
  brand/                   @souty/brand: colour tokens, Tailwind preset, self-hosted fonts
  tsconfig/                @souty/tsconfig: shared TypeScript configuration
.github/workflows/         Continuous integration
```

The packages have no build step: their `exports` point at the TypeScript
sources, which the app compiles (`transpilePackages`). Shared dependency
versions are declared once, in the `catalog` of `pnpm-workspace.yaml`.

## Recognition pipeline

```
camera frame → HandLandmarker (2 hands) → frameFromHands → FrameSampler (15 fps)
             → WindowBuffer (32 frames) → windowFeatures (32 × 132) → SignNet → SignDecoder → word
```

1. **Off the main thread.** The model and the WASM runtime load inside a Web
   Worker (`lib/sign.worker.ts`, started by `lib/signEngine.ts`), so the
   interface never freezes.
2. **Hand landmarks.** MediaPipe finds 21 points per hand, for up to two
   hands, resampled to a steady 15 frames per second.
3. **Features.** While a hand is in view, the last 32 frames (about two
   seconds) become features: each hand's shape relative to its wrist, where
   each wrist is and how it moves, and whether each hand is present. Signs
   can therefore move and use both hands.
4. **SignNet**, a temporal convolutional network of about 0.2 M parameters,
   outputs a probability per class. `@souty/sign-model` reads the weights
   directly from `sign_model.onnx` and evaluates the network itself: no ONNX
   runtime is shipped.
5. **Decoding** (`packages/sign-model/src/live.ts`) turns readings into words
   by the rules below. Only classes present in the vocabulary are ever shown
   or spoken.

### Decoding rules

| Rule | Value | Configured in |
|---|---|---|
| Sampling rate | 15 frames per second | `fps` in `sign_model.meta.json` |
| Window | 32 frames (≈ 2.1 s) | `window_frames` |
| Reading cadence | every 2 samples, only while a hand is visible | `decoding.stride_frames` |
| A word is accepted | the same sign wins **2 consecutive readings with ≥ 50 %** | `decoding.consecutive_hits`, `decoding.min_confidence` |
| Per-sign threshold | a sign may have its own threshold, and then wins over "no sign" when it reaches it | `decoding.label_min_confidence` |
| Held sign | accepted once, not repeated while held | `SignDecoder` |
| Same word again | not within 1.5 s | `LiveSignReader`, `repeatGapMs` |
| Hands lost | the sign in progress is dropped after 0.2 s without a hand | `LiveSignReader`, `handlessReset` |
| Next sign | after a word only the last 4 frames are kept, so the next word follows ≈ 0.7 s after the change | `LiveSignReader`, `heldWindowFrames` |

## The sign model

Three files in `apps/pwa/public/models/`, always replaced together:

| File | Content |
|---|---|
| `hand_landmarker.task` | MediaPipe hand landmark model (7.8 MB), identical to the one used to prepare the training data |
| `sign_model.onnx` | SignNet weights, stored as float16 (0.4 MB) |
| `sign_model.meta.json` | Class labels, window, frame rate, decoding rules, per-class test recall |

The model has **111 classes**: `none` (no sign), Tunisian signs from the
TunSL photo dataset, universal hand gestures from HaGRID, and the **45 signs
of the Ministry's recording** (the words and phrases of the four sentences,
and 27 letters of the signed alphabet). The app shows and speaks **53** of
them; the others stay in the model, where they absorb hand shapes that are
not part of the vocabulary.

The model is trained and exported by a separate training pipeline that is
not part of this repository.

### Replacing the model

Given a training export folder:

```bash
cp export/hand_landmarker.task export/sign_model.onnx export/sign_model.meta.json apps/pwa/public/models/
python packages/sign-model/scripts/onnx_fp16.py apps/pwa/public/models/sign_model.onnx   # float16: half the download
cp export/parity_fixtures.json packages/sign-model/test/
pnpm --filter @souty/sign-model test      # the app must reproduce the pipeline's numbers
```

Then bump `MODEL_VERSION` and update the file sizes in
`apps/pwa/lib/assets.ts`. The parity tests guarantee that the browser
computes what the training pipeline computed, within 1e-4.

## Vocabulary, voice and the signing avatar

### Vocabulary

`packages/vocabulary/src/index.ts` is the single source of truth: for each
sign, its model label, Derja word, English and French gloss, group and
origin.

| Group | Signs | Content |
|---|---|---|
| `papers` | 19 | The words of the four sentences |
| `days` | 7 | Monday to Sunday |
| `letters` | 27 | The signed alphabet |

Signs with a known hand shape are drawn from 21 landmark points (no image,
no face); signs made with movement or two hands are shown with a picture of
their meaning.

### Voice

Browsers have no Tunisian voice, and their Arabic voices read Derja with a
foreign accent. Souty therefore speaks **only recorded sentences**: the two
citizen sentences (S1 and S3), each recorded in one breath
(`public/audio/S1.mp3`, `S3.mp3`; the words in `lib/voiceSentences.ts`). A
clip plays only when the signed sentence is exactly that sentence; otherwise
the speaker button stays disabled. There is no text-to-speech fallback.

Clips are managed with `pnpm --filter @souty/pwa voice` (`scripts/voice.ts`).

### The signing avatar

A drawn character (`lib/avatar.ts`, `components/listen/SignAvatar.tsx`)
replays signing motion: 25 frames per second of body, both hands (21 points
each), facial expression and head turn, tracked with MediaPipe's pose, face
and hand models. Hands are drawn large with every finger outlined, so the
hand shape reads at a glance. It signs:

- the clerk's sentences S2 and S4, in voice → sign mode;
- each sign of the four sentences, in the sign check;
- each letter and day, close-up, in the children's lessons.

## Privacy and offline use

- **On-device.** Camera frames, hand landmarks and sentences stay on the
  phone. Every asset is served from the app's own origin, never from a CDN.
- **Offline.** A service worker (`public/sw.js`) caches the app shell; the
  model, the runtime, the voice clips and the avatar motion live in a
  persistent cache (`lib/assets.ts`, `lib/offline.ts`).
- **What can leave the phone:**
  - anonymous, cookieless page views (Vercel Web Analytics, when enabled);
  - a vote on a word (a random device id, the sign's label, yes or no), only
    when the user taps a vote button;
  - in voice → sign mode, audio handled by the browser's own speech
    recognition service.

## Accessibility

Many Deaf Tunisians do not read or write, so the interface shows **no text
other than the signed words**: every instruction is a picture and every
control an icon, each with an Arabic label for screen readers. An automated
test (`components/noVisibleText.test.ts`) enforces this rule on every
component. Controls are at least 48 px, and the main animations follow the
system's reduced-motion setting.

## Quality: tests and CI

`pnpm check` runs ESLint, the TypeScript compiler and the Vitest suites of
every package.

| Area | Tests |
|---|---|
| The browser reproduces the training pipeline's features and probabilities | `packages/sign-model/test/parity.test.ts`, `features.test.ts` |
| Live decoding rules | `packages/sign-model/test/live.test.ts` |
| Vocabulary and label-to-word mapping | `packages/vocabulary/src/index.test.ts`, `apps/pwa/lib/gestureDictionary.test.ts` |
| Voice: only exact recorded sentences are spoken | `apps/pwa/lib/voice.test.ts` |
| Avatar motion and the clerk's sentences | `apps/pwa/lib/avatar.test.ts` |
| Offline assets and model integrity | `apps/pwa/lib/assets.test.ts` |
| Community votes | `apps/pwa/lib/validation.test.ts` |
| No visible text but signed words | `apps/pwa/components/noVisibleText.test.ts` |
| Installable manifest | `apps/pwa/app/manifest.test.ts` |

GitHub Actions (`.github/workflows/ci.yml`) installs, builds and runs
`pnpm check` on every pull request and push. CI deploys nothing.

## Configuration and deployment

The app needs no configuration to run. Optional environment variables:

| Variable | Purpose |
|---|---|
| `KV_REST_API_URL` or `UPSTASH_REDIS_REST_URL` | Vote storage (Upstash Redis). Without it, the vote buttons are hidden |
| `KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_TOKEN` | Write token for the vote storage |
| `KV_REST_API_READ_ONLY_TOKEN` | Optional read-only token |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | Only for generating voice clips with `scripts/voice.ts` |

Never commit secrets: keep them in `.env.local` (git-ignored) or in the
hosting provider's settings.

The app is a standard Next.js project. To host it (for example on Vercel),
set the project's root directory to `apps/pwa`. Pushing to this repository
does not deploy anything by itself.

## Known limits

1. **Few signers.** The sentence signs were learned from a small number of
   people; a person the model has never seen is recognised less reliably.
   More signers, Deaf signers above all, is the main path to improvement.
2. **Phrase labels.** Some labels (`mousa3da_malia`, `bita9a_i3a9a`,
   `7adher_milaf_arja3li`, …) hold several signs and are recognised only as
   a whole.
3. **Hand tracking.** A hand MediaPipe does not find is invisible to the
   model, and browsers and phones track slightly differently.
4. **Voice coverage.** Only S1 and S3 are spoken; any other sentence,
   including S1 with a missed word, is not.
5. **The avatar** replays recorded signing and should be reviewed by Deaf
   signers before it is relied on.
6. **Votes measure agreement, not correctness**: anyone can vote.
7. **The children's lessons** are not a validated curriculum and have not
   yet been tried with children.

## Credits

- **Ministry of Social Affairs** (Tunisia), for the sign-language recording
  of the four sentences and the signed alphabet.
- [Tunisian Sign Language Dataset](https://doi.org/10.17632/fbjjgzgv7f.1)
  (Chakroun & Jerbi, 2023, Mendeley Data), collected with ATILS, the
  Tunisian Association of Sign Language Interpreters. CC BY 4.0.
- [HaGRID](https://github.com/hukenovs/hagrid) hand gesture dataset.
- [MediaPipe](https://developers.google.com/mediapipe) hand, pose and face
  landmarkers.
- Fonts: Readex Pro and Baloo Bhaijaan 2, SIL Open Font License
  (`packages/brand/fonts`).

---

<div align="center">

**Team Souty** · Meknassy, Sidi Bouzid, Tunisia

</div>
