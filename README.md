# ScriptCast

Describe an idea, shape the script with an AI writing agent, and get back a finished voice-over in a library voice or your own cloned voice.

> [!NOTE]
> **Early skeleton.** The backend is written: the database, private audio storage and three Supabase Edge Functions. The app screens are still the Expo starter and come next. The name, branding and this README will change as the project takes shape.

## Planned features

- **Writing agent.** Chat about what you need. The agent looks things up on the web when facts matter, keeps to a word budget for the target length, and saves every draft as a new version.
- **Six formats.** Short, explainer, narration, story, ad and podcast intro, each 10 to 180 seconds long.
- **One or two voices.** A single narrator, or a Host and Guest conversation.
- **Expressive delivery.** Tags such as `[excited]`, `[whispering]` and `[break]` are acted out, not read aloud.
- **Voice library and cloning.** Nine AI voices from Fish Audio, plus your own voice cloned from a short recording.
- **Recordings library.** Every voice-over is saved as an MP3 in private storage, ready to replay or share.
- **Daily limits.** Per-user and app-wide quotas keep the app inside OpenRouter's free tier.

## Tech stack

| Area | Choice |
| --- | --- |
| App | [Expo](https://expo.dev) SDK 58, React Native 0.88, React 19.3, TypeScript, Expo Router with typed routes, React Compiler |
| Sign-in | [Clerk](https://clerk.com) |
| Data and files | [Supabase](https://supabase.com) Postgres with row-level security, Supabase Storage |
| Server | Supabase Edge Functions (Deno) |
| AI | [OpenRouter](https://openrouter.ai): free chat models for the agent, free Fish Audio models for speech |
| Client data | TanStack Query, supabase-js |
| Audio | expo-audio, expo-file-system, expo-sharing, expo-document-picker |

## How it works

```mermaid
flowchart LR
    app["Expo app<br/>signed in with Clerk"]
    db[("Supabase Postgres + Storage<br/>row-level security")]
    fn["Supabase Edge Functions<br/>hold the OpenRouter key"]
    ai["OpenRouter<br/>chat and speech models"]

    app -- "Clerk session token" --> db
    app -- "Clerk session token" --> fn
    fn -- "reads and writes the user's rows" --> db
    fn --> ai
```

- **Sign-in.** Clerk signs users in. Supabase trusts Clerk as a third-party auth provider, so the app sends the Clerk session token with each request, and every row-level security policy compares the row's owner with the token's `sub` claim.
- **AI calls.** The OpenRouter key lives only in Edge Function secrets, never in the app. Each function verifies the Clerk token against Clerk's public keys, then calls OpenRouter with models and tools fixed on the server, so a caller can't switch to a paid model.
- **Usage.** Each OpenRouter request is counted in `usage_events` before it is sent. Users can read their own usage but can't write it.

### Edge Functions

| Function | Request body | What it does |
| --- | --- | --- |
| `studio-agent` | `{ projectId, message }` | Runs the writing agent for up to five steps (web research, then `save_script`), sends back drafts that go over the word budget, and saves the draft and the chat. Returns the reply, the steps it took and the updated project. |
| `generate-voiceover` | `{ projectId, voice, guestVoice?, speed? }` | Records the project's script as an MP3, stores it in the user's folder in the `audio` bucket, and returns the `generation` row. Speed goes from 0.5 to 2. |
| `voice-preview` | `{ voice }` or `{ cloneId }` | Speaks a fixed sample line in a library voice or a cloned voice. |

### Database

| Table | Holds |
| --- | --- |
| `profiles` | One row per Clerk user |
| `projects` | Title, brief, format, target length, number of voices, the current script and its revision |
| `messages` | The chat with the agent, including the steps it took |
| `voices` | Cloned voices, with their sample and preview audio |
| `generations` | Each recording: voices, script, status, audio file and length |
| `usage_events` | One row per OpenRouter request, for the daily limits |

Audio lives in a private `audio` bucket with one folder per Clerk user id.

## Project structure

```text
scriptcast/
├── app.json              Expo config and plugins
├── assets/               Icons and splash images (Expo defaults for now)
├── src/                  The app, built on Expo Router (still the Expo starter screens)
│   ├── app/              Screens and layouts
│   ├── components/
│   ├── constants/
│   └── hooks/
└── supabase/
    ├── config.jsonc      Supabase CLI config
    ├── migrations/       Tables, row-level security and the audio bucket
    └── functions/
        ├── _shared/      Auth, OpenRouter client, agent prompt, script rules, usage limits, voices
        ├── studio-agent/
        ├── generate-voiceover/
        └── voice-preview/
```

## Getting started

You need Node.js, a [Clerk](https://dashboard.clerk.com) application, a [Supabase](https://supabase.com/dashboard) project and an [OpenRouter](https://openrouter.ai/settings/keys) API key. The Supabase CLI runs through `npx`.

1. **Install dependencies.**

   ```bash
   npm install
   ```

2. **Connect Clerk to Supabase.** In Clerk, open the [Supabase integration setup](https://dashboard.clerk.com/setup/supabase), activate it and copy the Clerk domain. In Supabase, go to **Authentication → Sign In / Providers**, add **Clerk** as a third-party provider and paste the domain.

3. **Add the app's environment.** Create `.env` in the project root:

   ```dotenv
   EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
   EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_KEY=<publishable key or legacy anon key>
   ```

   These values are public by design, and row-level security protects the data. Secret keys never go in this file. `.env` is git-ignored.

4. **Create the database.**

   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```

5. **Set the Edge Function secrets.** Put them in `supabase/functions/.env`, which is git-ignored. `CLERK_ISSUER` is `https://` followed by the Clerk domain from step 2.

   ```dotenv
   CLERK_ISSUER=https://<your-instance>.clerk.accounts.dev
   OPENROUTER_API_KEY=sk-or-v1-...
   ```

   Then upload them:

   ```bash
   npx supabase secrets set --env-file supabase/functions/.env
   ```

   Supabase passes `SUPABASE_URL` and the project keys to the functions automatically. You can also set the daily limits, shown here with their defaults: `DAILY_GLOBAL_REQUEST_LIMIT=45` for the whole app, and `DAILY_USER_CHAT_LIMIT=30` and `DAILY_USER_SPEECH_LIMIT=15` per user.

6. **Deploy the functions.**

   ```bash
   npx supabase functions deploy
   ```

   This deploys all three. `supabase/config.jsonc` turns off Supabase's built-in JWT check for them, because they verify Clerk tokens themselves. Add `--use-api` if Docker isn't running.

7. **Run the app.**

   ```bash
   npx expo start
   ```

## Roadmap

- [x] Database schema, row-level security and private audio storage
- [x] Edge Functions for the writing agent, recording and voice previews
- [ ] Sign-in with Clerk
- [ ] Home screen with projects
- [ ] Studio: chat with the agent and review the script
- [ ] Voice picker, previews and voice cloning
- [ ] Record, play and share voice-overs
- [ ] Recordings library
- [ ] Final name, icon and branding
