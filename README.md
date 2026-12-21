# ScriptCast

Describe an idea, shape the script with an AI writing agent, and get back a finished voice-over in a library voice or your own cloned voice.

**Live web app:** [scriptcast.expo.app](https://scriptcast.expo.app) · **Android:** APK from [EAS Build](https://expo.dev/accounts/sakshamnarotra/projects/scriptcast/builds) · **iPhone:** build and install with Xcode ([steps](#run-on-an-iphone-with-xcode))

## Features

- **Writing agent.** Chat about what you need. The agent reads web pages when facts matter, keeps to a word budget for the target length, and saves every draft as a new version. Drafts that run long are sent back to the model by the server, not trusted to it.
- **Six formats.** Short, explainer, narration, story, ad and podcast intro, from 15 to 90 seconds.
- **One or two voices.** A single narrator, or a Host and Guest conversation. Ask for "a dialogue" in the chat and the agent switches.
- **Expressive delivery.** Tags such as `[excited]`, `[whispering]` and `[break]` are acted out by the voice model, not read aloud.
- **Voice library and cloning.** Nine AI voices from Fish Audio, plus your own voice, cloned from a 20-second recording or an uploaded clip. Cloning asks the user to confirm the voice is theirs or that they have permission.
- **Recordings library.** Every voice-over is an MP3 in private storage, with a player, share on mobile and download on the web.
- **Daily limits.** Per-user and app-wide quotas keep the demo inside OpenRouter's free tier.

## Tech stack

| Area | Choice |
| --- | --- |
| App | [Expo](https://expo.dev) SDK 58, React Native 0.88, React 19.3, TypeScript, Expo Router with typed routes, React Compiler |
| Sign-in | [Clerk](https://clerk.com) custom flows: email and password, email codes, new-device verification |
| Data and files | [Supabase](https://supabase.com) Postgres with row-level security, Supabase Storage |
| Server | Supabase Edge Functions (Deno) |
| AI | [OpenRouter](https://openrouter.ai): free tool-calling chat models for the agent, free Fish Audio models for speech |
| Client data | TanStack Query, supabase-js |
| Audio | expo-audio (playback and recording), expo-file-system, expo-sharing, expo-document-picker |
| Hosting | EAS Hosting for the web app, EAS Build for the Android APK |

## How it works

```mermaid
flowchart LR
    app["Expo app<br/>web, Android, iOS"]
    clerk["Clerk<br/>sign-in"]
    db[("Supabase Postgres + Storage<br/>row-level security")]
    fn["Supabase Edge Functions<br/>hold the OpenRouter key"]
    ai["OpenRouter<br/>chat and speech models"]

    app -- "sign in" --> clerk
    app -- "Clerk session token" --> db
    app -- "Clerk session token" --> fn
    fn -- "verified user id" --> db
    fn --> ai
```

- **Sign-in.** Clerk signs users in. Supabase trusts Clerk as a third-party auth provider, so the app sends the Clerk session token with each request, and every row-level security policy compares the row's owner with the token's `sub` claim.
- **AI calls stay on the server.** The OpenRouter key lives only in Edge Function secrets, never in the app bundle. Each function verifies the Clerk token's signature against Clerk's public keys (JWKS), then calls OpenRouter with models and tools fixed on the server, so a caller can't switch to a paid model.
- **Why the functions use the service role.** Clerk session tokens last 60 seconds, and an agent turn can take longer. The functions verify the token once, then use the service role with every query filtered by the verified user id. Storage paths read from the database must start with that id, so a user can't point a voice at someone else's file.
- **Quotas.** Requests are reserved before they're sent, in one Postgres function that takes an advisory lock, so two requests can't both take the last slot. Library voice previews are generated once and cached in a public bucket.
- **What users can write.** Users can create and edit projects and voices directly. Chat messages, recordings and usage rows are written only by the functions, so a reply, an audio path or a quota can't be forged.

### The agent loop

`studio-agent` runs up to five model calls per message, within a two-minute budget:

1. Send the system prompt (format, target length, current script), recent chat and the new message, with two tools: OpenRouter's `web_fetch` and a `save_script` function.
2. If the model calls `save_script`, clean the script (allowed tags only, no markdown), count the words and check them against the budget. Over budget: reply to the tool call with "too long" so the model rewrites. Within budget: save it as the next version.
3. If the model replies in text without saving, send it back to the tool once.
4. Finish with the model's short note and the steps taken (researched, draft too long, saved v2), which the app shows in the chat.

### Edge Functions

| Function | Request body | What it does |
| --- | --- | --- |
| `studio-agent` | `{ projectId, message }` | Runs the agent loop above. Returns the reply, the steps and the updated project. |
| `generate-voiceover` | `{ projectId, voice, guestVoice?, speed? }` | Records the project's script as an MP3 in the user's folder and returns the `generation` row. Library-voice dialogues record in one multi-speaker request; dialogues with a clone record a line at a time with real pauses. Speed is 0.75 to 1.5. |
| `voice-preview` | `{ voice }` or `{ cloneId }` | Returns `{ url }` for a fixed sample line in a library voice (cached publicly) or a cloned voice (signed for an hour). |

### Database

| Table | Holds |
| --- | --- |
| `profiles` | One row per Clerk user |
| `projects` | Title, brief, format, target length, number of voices, the current script and its version |
| `messages` | The chat with the agent, including the steps it took |
| `voices` | Cloned voices, with their sample and preview audio |
| `generations` | Each recording: voices, script, speed, status, audio file and length |
| `usage_events` | One row per OpenRouter request, for the daily limits |

Audio lives in a private `audio` bucket with one folder per Clerk user id. Library previews live in a public `previews` bucket.

## Project structure

```text
scriptcast/
├── app.json                Expo config and plugins
├── eas.json                EAS Build profiles (preview builds an Android APK)
├── assets/images/          App icon, splash and favicon
├── src/
│   ├── app/                Screens (Expo Router)
│   │   ├── (tabs)/         Projects, Voices, Library
│   │   ├── project/[id]    Studio: chat with the agent and review the script
│   │   ├── record/[id]     Pick voices and speed, then record
│   │   ├── recording/[id]  Player, share or download, script
│   │   ├── new.tsx         Plan a voice-over
│   │   ├── clone.tsx       Clone your voice
│   │   ├── account.tsx     Usage today and sign out
│   │   └── sign-in.tsx     Sign in and sign up
│   ├── components/         UI kit, voice picker, audio player, Studio pieces
│   ├── hooks/              TanStack Query hooks, voice previews
│   └── lib/                Supabase client, API calls, formats, voices, files (native and web)
└── supabase/
    ├── config.jsonc        Supabase CLI config
    ├── migrations/         Tables, row-level security, quota function and buckets
    └── functions/
        ├── _shared/        Auth, OpenRouter client, agent prompt, script rules, usage limits, voices
        ├── studio-agent/
        ├── generate-voiceover/
        └── voice-preview/
```

## Getting started

You need Node.js, a [Clerk](https://dashboard.clerk.com) application, a [Supabase](https://supabase.com/dashboard) project and an [OpenRouter](https://openrouter.ai/settings/keys) API key. The Supabase and EAS CLIs run through `npx`.

1. **Install dependencies.**

   ```bash
   npm install
   ```

2. **Set up Clerk.**
   - Turn on email with a verification code, and passwords.
   - Open the [Supabase integration setup](https://dashboard.clerk.com/setup/supabase) and activate it. This adds the `role` claim Supabase needs.
   - For the Android app, turn on the Native API on the **Native applications** page.

3. **Connect Clerk to Supabase.** In Supabase, go to **Authentication → Sign In / Providers → Third-Party Auth**, add **Clerk** and paste your Clerk domain.

4. **Add the app's environment.** Copy `.env.example` to `.env` and fill it in. These values are public by design; row-level security protects the data.

5. **Create the database.**

   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push --remote
   ```

6. **Set the Edge Function secrets** in `supabase/functions/.env` (git-ignored), then upload them:

   ```dotenv
   CLERK_ISSUER=https://<your-instance>.clerk.accounts.dev
   OPENROUTER_API_KEY=sk-or-v1-...
   ```

   ```bash
   npx supabase secrets set --env-file supabase/functions/.env --remote
   ```

   Optional daily limits, shown with their defaults: `DAILY_GLOBAL_REQUEST_LIMIT=40` for the whole app (OpenRouter's free tier allows 50 a day, and every retry counts), `DAILY_USER_CHAT_LIMIT=30` and `DAILY_USER_SPEECH_LIMIT=15` per user.

7. **Deploy the functions.** They verify Clerk tokens themselves, so Supabase's built-in JWT check is off.

   ```bash
   npm run deploy:functions -- --remote
   ```

8. **Run the app.**

   ```bash
   npx expo start          # press w for the web, or scan the QR code with Expo Go
   npx expo run:ios        # a local iOS build with Xcode
   ```

## Run on an iPhone with Xcode

You need a Mac with Xcode, an iPhone and a free Apple ID. The `ios/` folder is generated from `app.json` (Expo's Continuous Native Generation), so it isn't committed.

1. **Generate the iOS project** (needs CocoaPods: `brew install cocoapods`):

   ```bash
   npx expo prebuild --platform ios
   ```

2. **Open `ios/ScriptCast.xcworkspace`** in Xcode (the workspace, not the `.xcodeproj`).
3. **Sign the app.** Select the **ScriptCast** target, open **Signing & Capabilities**, tick **Automatically manage signing** and pick your Apple ID under **Team** (add it in **Xcode → Settings → Accounts** first). If Xcode says the bundle identifier is taken, change it to something unique, like `com.yourname.scriptcast`.
4. **Build in Release** so the app runs without your Mac: **Product → Scheme → Edit Scheme… → Run → Build Configuration: Release**.
5. **Prepare the iPhone.** Connect it with a cable, tap **Trust**, then turn on **Settings → Privacy & Security → Developer Mode** and restart when asked.
6. **Run.** Pick your iPhone as the run destination and press **⌘R**. The first time, open **Settings → General → VPN & Device Management** on the phone and trust your developer certificate.

With a free Apple ID the app works for 7 days; run it from Xcode again to renew. The Apple Developer Program ($99 a year) removes that limit and allows TestFlight and the App Store. To use the iOS Simulator instead, add an iOS runtime in **Xcode → Settings → Components** and run `npx expo run:ios`.

## Deploying

- **Web:** `npm run deploy:web` exports the site and deploys it to EAS Hosting.
- **Android APK:** add the three `EXPO_PUBLIC_` values as EAS environment variables (`eas env:create`), then run `npx eas-cli build -p android --profile preview`.

## Checks

```bash
npm run lint             # ESLint with the Expo config
npm run typecheck        # TypeScript
npm run check:functions  # Deno type-check of the Edge Functions
```

The app has been tested end to end on the live web app in Chrome, a Release build on the iOS 27 Simulator and the Android APK on an Android 15 emulator: sign-up and sign-in (with Clerk's email and phone codes and new-device checks), writing and revising with the agent, one- and two-voice recordings, playback, share and download, cloning from the microphone and from a file, the library, deletes and sign-out. A second test account confirmed that one user can't read, change, record with or link to another user's data.

## Credits

- Inspired by the [Agentic Voice Studio](https://github.com/piyush-eon/agentic-voice-studio) tutorial by RoadsideCoder. ScriptCast is a separate implementation that moves every AI call to the server.
- Voices by [Fish Audio](https://fish.audio) through [OpenRouter](https://openrouter.ai).