<p align="center">
  <img src="assets/images/logo.png" alt="ScriptCast logo" width="96">
</p>

<h1 align="center">ScriptCast</h1>

<p align="center">
  <b>Turn an idea into a finished voice-over.</b>
  <br>
  An AI agent researches and writes the script, then it's recorded in a library voice or your own cloned voice.
  <br>
  One React Native codebase for the web, Android and iPhone.
</p>

<p align="center">
  <a href="https://scriptcast.expo.app"><b>Try the live app</b></a>
  &nbsp;·&nbsp;
  <a href="https://expo.dev/artifacts/eas/5BLDOz81WwXca-wYmj8CoyOUCvP2FTHr6JqsWM4GMcU.apk"><b>Download for Android</b></a>
  &nbsp;·&nbsp;
  <a href="#run-on-an-iphone-with-xcode"><b>Run on iPhone</b></a>
</p>

<p align="center">
  <img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white">
  <img alt="React Native 0.88" src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black">
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="Supabase" src="https://img.shields.io/badge/Backend-Supabase-3ECF8E?logo=supabase&logoColor=white">
  <img alt="Clerk" src="https://img.shields.io/badge/Auth-Clerk-6C47FF?logo=clerk&logoColor=white">
  <img alt="OpenRouter" src="https://img.shields.io/badge/AI-OpenRouter-6467F2">
  <img alt="Web, Android and iOS" src="https://img.shields.io/badge/Platforms-Web%20%7C%20Android%20%7C%20iOS-5B3DF5">
  <img alt="MIT license" src="https://img.shields.io/badge/License-MIT-blue">
</p>

<p align="center">
  <img src="docs/screenshots/hero.png" alt="ScriptCast on Android: chatting with the writing agent, the finished script, choosing a voice and playing the recording" width="100%">
</p>

---

## Contents

- [What it does](#what-it-does)
- [Features](#features)
- [Screens](#screens)
- [How it works](#how-it-works)
- [Engineering highlights](#engineering-highlights)
- [Compared with the original tutorial](#compared-with-the-original-tutorial)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started) (about 30 minutes, all free)
- [Run on an iPhone with Xcode](#run-on-an-iphone-with-xcode)
- [Build the Android app](#build-the-android-app)
- [Deploy the website](#deploy-the-website)
- [Troubleshooting](#troubleshooting)
- [Concepts in plain English](#concepts-in-plain-english)
- [Project structure](#project-structure)
- [Scripts](#scripts)
- [Testing](#testing)
- [Costs and limits](#costs-and-limits)
- [Ideas for next steps](#ideas-for-next-steps)
- [Credits](#credits)

## What it does

1. **Describe it.** Type an idea such as "A 30-second Short on why cats sleep so much", then pick a format, a length, and one narrator or a Host and Guest conversation.
2. **The agent writes it.** It reads web pages when facts matter, keeps to the word count your length allows, and saves every draft as a new version. Ask for changes in the chat, or tap a suggestion such as "Make it punchier".
3. **Record it.** Choose a voice from the library or your own clone and a speed, then press **Record**. Tags in the script such as `[excited]` or `[break]` are performed, not read aloud.
4. **Play, share, download.** Every recording is saved as an MP3 in your library. Share it from a phone or download it on the web.

## Features

**Writing**

- **An agent with tools.** On each message the model can read web pages with OpenRouter's `web_fetch` tool and must save drafts through a `save_script` tool. The chat shows each step: researched, draft too long, saved v2.
- **Length is enforced by code.** A draft that runs over the word budget for its length is sent back to the model with the exact limit.
- **Six formats:** Short, Explainer, Narration, Story, Ad and Podcast intro, from 15 to 90 seconds.
- **One or two voices.** Ask for "a dialogue" and the agent rewrites the script as a Host and Guest conversation.

**Voices**

- **Nine library voices** from Fish Audio, each with a sample you can play.
- **Voice cloning.** Read a short passage aloud for about 20 seconds, or upload a clip. The app asks you to confirm the voice is yours or that you have permission.
- **Expressive delivery:** emotions, emphasis and pauses written as tags in the script.

**Everywhere**

- **Web, Android and iPhone** from one codebase. On a wide screen the Studio shows the chat and the script side by side; on a phone they're tabs.
- **A library of recordings** with a waveform player, filters, share and download.
- **Sign-in with Clerk:** email and password, email codes, and a check by email when you sign in on a new device.

**Safe by design**

- **The AI key never reaches the app.** All AI calls run on the server, after the user's sign-in is verified.
- **Each user sees only their own data,** enforced by the database itself.
- **Fair daily limits** keep the free AI quota from running out because of one user.

## Screens

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/studio-chat.png" alt="Chat with the writing agent" width="220"><br><sub><b>Chat with the agent</b></sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/studio-script.png" alt="The finished script with a word meter" width="220"><br><sub><b>Review the script</b></sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/record.png" alt="Choosing a voice before recording" width="220"><br><sub><b>Pick a voice</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/player.png" alt="Playing a recording" width="220"><br><sub><b>Play and share</b></sub></td>
    <td align="center"><img src="docs/screenshots/clone-record.png" alt="Recording a voice sample to clone" width="220"><br><sub><b>Clone your voice</b></sub></td>
    <td align="center"><img src="docs/screenshots/voices.png" alt="Your cloned voices and the voice library" width="220"><br><sub><b>Voice library</b></sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/studio-desktop.png" alt="The Studio in a desktop browser, with the chat and the script side by side" width="90%">
  <br>
  <sub>On a desktop browser, the Studio shows the chat and the script side by side.</sub>
</p>

## How it works

Four services work together. You'll create a free account for the last three during setup.

| Piece | Its job |
| --- | --- |
| **The app** (Expo, React Native) | The screens you use, on the web, Android and iPhone |
| **Clerk** | Signs people in and gives the app a short-lived pass (a session token) |
| **Supabase** | Stores projects, chats and recordings, and runs the server code that talks to the AI |
| **OpenRouter** | Provides the AI models: chat models write the scripts, Fish Audio models speak them |

```mermaid
flowchart LR
    app["ScriptCast app<br/>web, Android, iPhone"]
    clerk["Clerk<br/>sign-in"]
    db[("Supabase<br/>Postgres + Storage")]
    fn["Supabase Edge Functions<br/>hold the AI key"]
    ai["OpenRouter<br/>chat and voice models"]

    app -- "1. sign in" --> clerk
    app -- "2. read and save your data<br/>(with the session token)" --> db
    app -- "3. write or record<br/>(with the session token)" --> fn
    fn -- "4. checks the token,<br/>then calls the AI" --> ai
    fn -- "5. saves the result" --> db
```

The app reads and saves your projects directly in the database, and the database only returns rows that belong to you. Anything that needs the AI goes through an Edge Function, the only place that holds the OpenRouter key.

**What happens when you press Record:**

```mermaid
sequenceDiagram
    participant A as App
    participant F as generate-voiceover function
    participant D as Postgres and Storage
    participant O as OpenRouter (Fish Audio)
    A->>F: projectId, voice, speed + Clerk session token
    F->>F: Verify the token against Clerk's public keys
    F->>D: Load the script and voice. Reserve today's requests
    F->>O: Text to speech (one request, or one per line for a cloned dialogue)
    O-->>F: MP3 audio
    F->>D: Save the MP3 in your private folder and mark the recording done
    F-->>A: The finished recording
```

<details>
<summary><b>The agent loop, step by step</b></summary>

<br>

The `studio-agent` function runs up to five model calls per message within a two-minute budget:

1. It sends the model a system prompt (format, target length, the current script), the recent chat and your new message, along with two tools: `web_fetch` and `save_script`.
2. When the model calls `save_script`, the function cleans the script (allowed tags only, no markdown), counts the words and compares them with the budget of 2.5 words per second. Over budget, the model gets "too long" with the exact limit and rewrites. Within budget, the draft is saved as the next version.
3. If the model answers in text without saving, it's sent back to the tool once.
4. The turn ends with the model's short note and the steps it took, which the app shows in the chat.

</details>

<details>
<summary><b>The Edge Functions</b></summary>

<br>

| Function | Request body | What it does |
| --- | --- | --- |
| `studio-agent` | `{ projectId, message }` | Runs the agent loop above and returns the reply, the steps and the updated project |
| `generate-voiceover` | `{ projectId, voice, guestVoice?, speed? }` | Records the script as an MP3 in the user's folder and returns the recording. Library-voice dialogues record in one multi-speaker request; dialogues with a clone record one line at a time and are joined with short pauses |
| `voice-preview` | `{ voice }` or `{ cloneId }` | Returns a link to a short sample. Library samples are made once and cached for everyone |

</details>

<details>
<summary><b>The database</b></summary>

<br>

| Table | Holds | Who can write it |
| --- | --- | --- |
| `profiles` | One row per Clerk user | The user |
| `projects` | Brief, format, length, number of voices, the current script and its version | The user and the agent |
| `messages` | The chat, including the agent's steps | Only the server |
| `voices` | Cloned voices and their sample files | The user |
| `generations` | Each recording: voices, script, speed, status and the MP3's path | Only the server (users can delete) |
| `usage_events` | One row per AI request, for the daily limits | Only the server |

Recordings and voice samples live in a private `audio` bucket, in a folder named after each user's Clerk id. Library previews live in a public `previews` bucket. The schema is in [`supabase/migrations`](supabase/migrations).

</details>

## Engineering highlights

- **A server-side agent with tool calling.** The loop, the tools and the models are fixed on the server, so a caller can't switch to a paid model or another tool.
- **Short-lived tokens handled correctly.** Clerk session tokens expire after 60 seconds, but an agent turn can take two minutes. Each function verifies the token's signature once against Clerk's public keys (JWKS). It then uses the service role with every query filtered by the verified user id, and only reads storage paths that start with that id.
- **Atomic quotas.** Requests are reserved before they're sent, in a Postgres function that takes an advisory lock, so two requests can't both take the last slot. Retries and fallback models count too, because OpenRouter counts every attempt.
- **Less waste on a free tier.** A narration records in one request, library previews are generated once and cached, and dialogues with library voices use one multi-speaker request.
- **Platform-specific code where it matters.** Phones record `.m4a`. Browsers record WebM or MP4 depending on the browser, so the web build converts samples to 24 kHz mono WAV with the Web Audio API (`files.web.ts` beside `files.ts`).
- **Accessible controls.** Buttons have labels and roles, and the play and delete buttons sit beside the selectable area so VoiceOver can reach each one.
- **Tested on three platforms** before release: the live web app, an iOS Simulator Release build and the Android APK on an emulator, plus 30 API and security checks with two accounts. See [Testing](#testing).

## Compared with the original tutorial

ScriptCast started from RoadsideCoder's [Agentic Voice Studio](https://github.com/piyush-eon/agentic-voice-studio) tutorial and was rebuilt from an empty Expo project, with the AI moved to the server.

| | Agentic Voice Studio (tutorial) | ScriptCast |
| --- | --- | --- |
| Where the AI key lives | In the app, as an `EXPO_PUBLIC_` value | Only in Edge Function secrets |
| Where the agent runs | On the phone | In a Supabase Edge Function |
| Daily limits | Usage rows written by the app | Requests reserved on the server in one atomic transaction |
| Platforms | iOS and Android | Web (with a desktop layout), Android APK and iPhone via Xcode |
| A narration recording | One request per sentence, with real pauses | One request per recording, to save free quota |
| Library voices | 21, with photos | 9, with initials |
| Styling | NativeWind (Tailwind classes) | `StyleSheet` with a small design system |
| Paid plans, Face ID, notifications | Included | Not included |

## Tech stack

| Layer | What's used |
| --- | --- |
| App | [Expo](https://expo.dev) SDK 58, React Native 0.88, React 19.3 with the React Compiler, TypeScript (strict), Expo Router with typed routes |
| Sign-in | [Clerk](https://clerk.com) custom flows: email and password, email codes, new-device checks |
| Database and files | [Supabase](https://supabase.com) Postgres with row-level security, Supabase Storage |
| Server | Supabase Edge Functions (Deno), `jose` for token checks |
| AI | [OpenRouter](https://openrouter.ai): free tool-calling chat models for the agent, free [Fish Audio](https://fish.audio) models for speech |
| Server state | TanStack Query |
| Audio | `expo-audio` for playback and recording, `expo-file-system`, `expo-sharing`, `expo-document-picker` |
| Hosting | EAS Hosting for the website, EAS Build for the Android APK |

## Getting started

You'll set up three free accounts, paste a few keys into two files, and run five commands. It takes about 30 minutes the first time.

### What you need

| You need | Why | Check it |
| --- | --- | --- |
| [Node.js](https://nodejs.org) 20 or newer | Runs the app's tools | `node --version` |
| [Git](https://git-scm.com) | Downloads the code | `git --version` |
| A [Clerk](https://dashboard.clerk.com) account | Sign-in | Free |
| A [Supabase](https://supabase.com/dashboard) account | Database, storage and server code | Free |
| An [OpenRouter](https://openrouter.ai) account | The AI models | Free, no card needed |

You don't need to install the Supabase or Expo command-line tools: the commands below run them with `npx`.

### 1. Get the code

```bash
git clone https://github.com/sakshaaamm/scriptcast.git
cd scriptcast
npm install
cp .env.example .env
cp supabase/functions/.env.example supabase/functions/.env
```

> **Two `.env` files, two audiences.** The root `.env` holds public values that are built into the app. `supabase/functions/.env` holds secrets that only the server sees. Both files are git-ignored, so your keys never end up on GitHub.

### 2. Clerk: sign-in

1. In the [Clerk dashboard](https://dashboard.clerk.com), create an application. Turn on **Email** and **Password**.
2. Under **Configure → User & authentication**, make sure sign-up verifies the email with a **verification code**. Turn off **phone number** if you don't want new users to verify one by text message.
3. Open [Clerk's Supabase integration](https://dashboard.clerk.com/setup/supabase), choose your app and click **Activate**. Copy the **Clerk domain** it shows, which looks like `happy-otter-12.clerk.accounts.dev`.
4. For the phone apps, open **Native applications** and turn on the **Native API**.
5. Under **API keys**, copy the **Publishable key** into `.env` as `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`.

✅ `.env` now has a value starting with `pk_test_`.

### 3. Supabase: database and server

1. In the [Supabase dashboard](https://supabase.com/dashboard), create a project. Save the database password somewhere safe.
2. Open **Authentication → Sign In / Providers → Third-Party Auth**, add **Clerk**, and paste the Clerk domain from step 2.
3. Click **Connect** at the top of the dashboard (or open **Project Settings → API Keys**). Copy the **Project URL** into `EXPO_PUBLIC_SUPABASE_URL` and the **publishable key** into `EXPO_PUBLIC_SUPABASE_KEY`.
4. Note your **project ref**: the short id in the dashboard's address, for example `abcdefghijklmnopqrst` in `supabase.com/dashboard/project/abcdefghijklmnopqrst`.

✅ `.env` now has all three values filled in.

### 4. OpenRouter: the AI

1. At [openrouter.ai/settings/keys](https://openrouter.ai/settings/keys), click **Create key** and give it a small credit limit, such as $1. ScriptCast only uses free models, so the limit is just a safety net.
2. Paste the key into `supabase/functions/.env` as `OPENROUTER_API_KEY`.
3. In the same file, set `CLERK_ISSUER` to `https://` followed by your Clerk domain.

✅ `supabase/functions/.env` has both values. Never paste this key into the root `.env`: everything there is built into the app.

### 5. Create the database and deploy the server

```bash
npx supabase login                                  # opens a browser to sign in
npx supabase link --project-ref <your-project-ref>
npx supabase db push --remote                       # creates the tables, security rules and buckets
npx supabase secrets set --env-file supabase/functions/.env --remote
npm run deploy:functions                            # uploads the three Edge Functions
```

✅ In the Supabase dashboard, **Table Editor** lists six tables and **Edge Functions** lists `studio-agent`, `generate-voiceover` and `voice-preview`.

### 6. Run it

```bash
npm run web
```

Open [http://localhost:8081](http://localhost:8081), create an account and start your first voice-over. The first draft takes 30 to 100 seconds on the free models.

To run on a phone: use [Xcode for an iPhone](#run-on-an-iphone-with-xcode), or [build the Android app](#build-the-android-app). With Android Studio installed, `npm run android` builds and opens the app in an Android emulator.

## Run on an iPhone with Xcode

You need a Mac with Xcode, an iPhone and a free Apple ID. The `ios/` folder is generated from `app.json` (Expo calls this Continuous Native Generation), so it isn't in the repo.

1. **Generate the iOS project.** This needs CocoaPods (`brew install cocoapods`).

   ```bash
   npx expo prebuild --platform ios
   ```

2. **Open `ios/ScriptCast.xcworkspace` in Xcode.** Open the workspace, not the `.xcodeproj`.
3. **Sign the app.** Select the **ScriptCast** target and open **Signing & Capabilities**. Tick **Automatically manage signing** and choose your Apple ID under **Team**; add the account first under **Xcode → Settings → Accounts**. If Xcode says the bundle identifier is taken, change it to something unique, such as `com.yourname.scriptcast`.
4. **Build in Release**, so the app runs without your Mac: **Product → Scheme → Edit Scheme… → Run → Build Configuration: Release**.
5. **Prepare the iPhone.** Connect it with a cable and tap **Trust**. Then turn on **Settings → Privacy & Security → Developer Mode** and restart the phone when asked.
6. **Run.** Choose your iPhone at the top of Xcode and press **⌘R**. The first time, open **Settings → General → VPN & Device Management** on the phone and trust your developer certificate.

With a free Apple ID the app stops opening after 7 days; run it from Xcode again to renew it. The Apple Developer Program ($99 a year) removes that limit and allows TestFlight and the App Store.

To use the iOS Simulator instead: add an iOS runtime under **Xcode → Settings → Components**, then run `npx expo run:ios`.

## Build the Android app

Expo builds the APK in the cloud, so you don't need Android Studio. You need a free [Expo account](https://expo.dev/signup).

> **Forked this repo?** Delete `owner` and `extra.eas.projectId` from `app.json` first. They point to the original author's Expo project, and `eas init` adds your own.

```bash
npx eas-cli@latest login
npx eas-cli@latest init                   # links the project to your Expo account
npx eas-cli@latest env:create --name EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY --value <value> --environment preview --visibility plaintext
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_URL --value <value> --environment preview --visibility plaintext
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_KEY --value <value> --environment preview --visibility plaintext
npm run build:android
```

The build takes 10 to 20 minutes and ends with a download link. Open it on an Android phone and allow installs from your browser when asked.

## Deploy the website

```bash
npm run deploy:web
```

This exports the web build and publishes it with EAS Hosting. It uses the same Expo project as the Android build, so run `npx eas-cli@latest init` first if you haven't. The first deploy asks you to choose a free `your-name.expo.app` address.

## Troubleshooting

| What you see | Why | Fix |
| --- | --- | --- |
| "Missing app configuration" | The root `.env` is missing or incomplete | Copy `.env.example` to `.env`, fill in all three values, and restart `npm run web` |
| Sign-in works, but projects never load or show a permissions error | Supabase doesn't trust Clerk yet | Do step 2.3 (activate Clerk's Supabase integration) and step 3.2 (add Clerk under Third-Party Auth) |
| "Your session has expired" or "Sign in to use ScriptCast" from the agent | The server can't verify Clerk tokens | Check `CLERK_ISSUER` in `supabase/functions/.env`, then run `npx supabase secrets set …` again |
| "The server's OpenRouter key is invalid" | Wrong or deleted key | Put a working key in `supabase/functions/.env` and upload the secrets again |
| "OpenRouter's free daily quota is used up" | The free tier allows 50 requests a day per OpenRouter account | Wait until midnight UTC, or add $10 of OpenRouter credit for 1,000 a day |
| "The free AI models are busy right now" | Free models are shared and sometimes overloaded | Try again in a minute |
| Sign-up asks for a phone number | Clerk requires one | Turn off phone numbers under **User & authentication** in Clerk |
| "Too many requests" while signing up | Clerk limits how many codes it sends | Wait a few minutes |
| The Android app can't sign in | Clerk's Native API is off | Turn it on under **Native applications** in Clerk |
| `pod: command not found` | CocoaPods isn't installed | `brew install cocoapods` |
| Xcode: "Failed to register bundle identifier" | Someone already uses that id | Change the bundle identifier in **Signing & Capabilities** |
| iPhone: "Untrusted Developer" | First run of your own build | Trust your certificate in **Settings → General → VPN & Device Management** |
| The microphone does nothing on the web | The browser blocked it | Allow microphone access in the address bar. Recording needs `https` or `localhost` |

## Concepts in plain English

- **Expo and React Native.** React Native lets one JavaScript codebase run as a real iPhone and Android app. Expo adds tools for building, testing and publishing, and lets the same code run in a browser.
- **Expo Router.** Every file in `src/app` is a screen, and the file path is the screen's address, so `src/app/project/[id].tsx` is `/project/123`.
- **Session token.** After you sign in, Clerk gives the app a pass that expires after 60 seconds and renews itself. The app sends it with every request so the server knows who's asking.
- **Row-level security (RLS).** Rules inside the database that decide which rows each user can see or change. Even if someone wrote their own app against this database, they'd only ever get their own rows.
- **Edge Function.** A small piece of server code that runs on Supabase when the app calls it. It's the only place that holds the AI key.
- **Environment variables (`.env`).** Settings kept outside the code, such as keys and addresses. Values starting with `EXPO_PUBLIC_` are built into the app, so only public values go there.
- **Tool calling.** Instead of only replying with text, the AI model can ask to run a tool, such as "fetch this web page" or "save this script". The server runs it and sends the result back.
- **Voice cloning.** The voice model listens to a short sample of a voice and speaks new text in that voice. ScriptCast sends the sample with each request and doesn't train or keep a model.

## Project structure

```text
scriptcast/
├── app.json                 Expo config: name, icons, permissions, plugins
├── eas.json                 Cloud build profiles (preview builds the Android APK)
├── assets/images/           App icon, splash screen and favicon
├── docs/screenshots/        Images for this README
├── src/
│   ├── app/                 Screens (Expo Router: one file per screen)
│   │   ├── (tabs)/          Projects, Voices and Library tabs
│   │   ├── project/[id].tsx Studio: chat with the agent, review the script
│   │   ├── record/[id].tsx  Choose voices and speed, then record
│   │   ├── recording/[id]   Player, share or download, script
│   │   ├── new.tsx          Plan a new voice-over
│   │   ├── clone.tsx        Clone your voice
│   │   ├── account.tsx      Today's usage and sign out
│   │   └── sign-in.tsx      Sign in and sign up
│   ├── components/          UI kit, voice picker, audio player, Studio pieces
│   ├── hooks/               Data hooks (TanStack Query) and voice previews
│   └── lib/                 Supabase client, API calls, formats, voices, files (native and web)
└── supabase/
    ├── config.jsonc         Supabase CLI settings
    ├── migrations/          Tables, security rules, the quota function and buckets
    └── functions/
        ├── _shared/         Token checks, OpenRouter client, agent prompt, script rules, limits
        ├── studio-agent/
        ├── generate-voiceover/
        └── voice-preview/
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run web` | Starts the app in your browser at `localhost:8081` |
| `npm run ios` | Builds and opens the app in the iOS Simulator (needs Xcode) |
| `npm run android` | Builds and opens the app in an Android emulator (needs Android Studio) |
| `npm run lint` | Checks the code style with ESLint |
| `npm run typecheck` | Checks the TypeScript types |
| `npm run check:functions` | Type-checks the Edge Functions with Deno |
| `npm run deploy:functions` | Uploads the Edge Functions to Supabase |
| `npm run deploy:web` | Publishes the website with EAS Hosting |
| `npm run build:android` | Builds the Android APK in the cloud |

## Testing

Before release, every feature was run end to end on three platforms:

| Platform | How | What was covered |
| --- | --- | --- |
| Web (live site, Chrome) | Playwright, with a fake microphone | Sign-up with email and phone codes, sign-in, writing and revising, switching to a dialogue and back, recording, playback, MP3 download, cloning from the microphone, library filters, usage, deletes, sign-out |
| iPhone (iOS Simulator, Release build) | Maestro | Sign-in with the new-device check, staying signed in after a restart, writing, previews, the player, the share sheet, cloning from the Files app, deletes, sign-out |
| Android (APK on an emulator) | Maestro | Sign-in, Studio, previews, the player, the share sheet, microphone recording, cloning from Downloads, library filters, sign-out, a protected link while signed out |

A separate run of 30 API checks with two accounts confirmed that one user can't read, change, record with or link to another user's data. It also confirmed that users can't write chat messages, recordings or usage rows, and that forged tokens are refused.

Day-to-day checks: `npm run lint`, `npm run typecheck` and `npm run check:functions`.

## Costs and limits

- **Everything runs on free tiers.** Clerk, Supabase, OpenRouter's free models, EAS Hosting and EAS Build all have free plans that cover a portfolio project.
- **OpenRouter's free tier allows 50 AI requests a day** across the whole app. A chat message uses 1 to 5, a recording 1, and a dialogue with a cloned voice 1 per line. ScriptCast stops at 40 a day and gives each user up to 30 writing and 15 recording requests. Adding $10 of OpenRouter credit raises the free-model limit to 1,000 a day.
- **Free models can be slow or busy.** A first draft usually takes 30 to 100 seconds.

## Ideas for next steps

- Stream the agent's steps to the app as they happen, instead of showing a timer.
- Move long recordings to a background job, so long dialogues don't keep a request open.
- Add a paid plan with premium voices and higher limits.
- Show captions that follow the audio, using the word timings the speech API can return.
- Publish to the App Store and Google Play with EAS Submit.
- Run the end-to-end tests automatically on every push.

## Credits

- Built on the idea and design of [Agentic Voice Studio](https://github.com/piyush-eon/agentic-voice-studio) by [RoadsideCoder](https://www.youtube.com/@RoadsideCoder), a React Native project tutorial on YouTube.
- Voices by [Fish Audio](https://fish.audio), through [OpenRouter](https://openrouter.ai).
- Made with [Expo](https://expo.dev), [Clerk](https://clerk.com) and [Supabase](https://supabase.com).

## License

[MIT](LICENSE) © 2026 Saksham Narotra