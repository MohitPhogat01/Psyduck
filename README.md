# Psyduck

A calm, personal organizer for Android and iOS, with a browser preview. Built with Expo SDK 58, React Native, Expo Router, and TypeScript.

## Quick start

Node 24 is recommended (`.nvmrc`). On a fresh checkout, run `npm ci`.

```sh
# Web dev server
npm run web

# Production web preview (http://127.0.0.1:8081)
npm run build:web
npm run preview

# Mobile dev server (Expo Go for SDK 58, or a dev/preview build)
npm start
```

`npm run android` and `npm run ios` require the corresponding emulator/simulator.

## Features

- **Today:** quick capture, tasks, subtasks, priorities, daily/weekly recurrence, check-in, evening review, and **Up next** (upcoming medication, water, and priority tasks). Time-aware room window with reduced-motion support.
- **My things:** items with location hierarchy (`Home → Bedroom → …`), recent place suggestions, Move item action, categories, notes, and pins.
- **Saved:** private notes, links, and wishlists (price, priority, Want/Bought filter).
- **Plans:** week navigator, dated tasks, goals with manual progress, and weekly review carry-forward.
- **Search & Undo:** search across all entries; 10-second Undo for deletions, completions, purchase status, and weekly reschedules (session-only).
- **Reminders:** off by default. Device-local scheduled notifications for daily check-in, evening review, timed tasks, medication (Taken/Skip actions, up to 8 daily times), and water (30–240 min intervals, snooze, pause today). Web preview saves preferences without sending scheduled notifications.
- **Psyduck chat:** English, Hindi, and Hinglish capture assistant that proposes schema-validated cards to review before saving (tasks, items, notes, wishes, goals, medication/water schedules). Session-only; existing entries and cycle data are never uploaded.
- **My cycle:** optional encrypted journal (AES-GCM via SecureStore on native, PBKDF2-SHA256 4-digit PIN on web) isolated from main storage, search, widgets, and backups. Includes a read-only in-memory demo. Cycle bands are rough display heuristics—not medical or contraceptive advice.
- **Widgets & sharing:** Android/iOS home-screen widgets (today's tasks + quick-add) and incoming share-link review screen. Requires an installed native build.
- **Storage & backups:** local AsyncStorage (unencrypted for main data) with validated JSON export/restore in Settings → Privacy & data → Backup & restore. Restoring pauses reminders.

## Psyduck chat backend

Private-circle builds connect to `https://psyduck-circle-759610b1.expo.app/api/chat` (Groq `openai/gpt-oss-20b` primary, Gemini `gemini-3.5-flash-lite` fallback). Optionally override with a personal Groq or Gemini key in Settings → AI connection (SecureStore on native, memory-only on web).

Server secrets live in ignored `.env.ai.local` and EAS production env. Client config (`EXPO_PUBLIC_AI_URL`, `EXPO_PUBLIC_AI_ACCESS_TOKEN` matching server `AI_ACCESS_TOKEN`) lives in `.env.local`:

```sh
# Push server secrets and redeploy the API-only export
npx eas-cli@latest env:push production --path .env.ai.local --force
npm run build:ai
npx eas-cli@latest deploy --export-dir dist-ai --environment production --prod --non-interactive --no-source-maps

# Push client env for preview builds
npx eas-cli@latest env:push preview --path .env.local --force
```

Always deploy `dist-ai`, not the main web export. `metro.config.js` excludes `.env.ai.*` and `.env.client.*` from the JS bundle. Rotate keys by redeploying and removing superseded deployments from Expo hosting.

## Verify

```sh
npm run typecheck
npm run lint
npm test
npm run build:web
npm run test:e2e
npm run build:check
```

`test:e2e` requires Playwright Chromium (`npx playwright install chromium`) or `PLAYWRIGHT_CHROMIUM_EXECUTABLE`:

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE='/Applications/Brave Browser.app/Contents/MacOS/Brave Browser' npm run test:e2e
```

`build:check` only exports JS/Hermes bundles; native delivery, widgets, sharing, biometrics, and keyboards still require physical-device verification.

## Android builds (EAS)

Linked to `@psyduck2/psyduck` (`com.littleplace.organizer`). Profiles live in `eas.json`:

```sh
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview        # universal APK
npx eas-cli@latest build --platform android --profile preview-arm64  # smaller arm64-v8a APK
npx eas-cli@latest build --platform android --profile production     # Play Store AAB
```

- Latest private ARM64 build: **0.1.3 (build 4)** — [download APK](https://expo.dev/artifacts/eas/Hl6203CzZXzPFNj-TmPq1MyO5sgkCAsGSLnziXh5zl8.apk) (ID: `0b689f65-3e01-4c68-b37c-9cab5a3efc4d`).
- Install over an existing build to keep local data and retain the same signing key.

## Project map

- `src/app/` — Expo Router routes and layouts
- `src/components/` — UI components, screens, forms, icons, and illustrations
- `src/lib/` — schema/recurrence (`model.ts`), store (`store.tsx`), reminders (`reminders.ts` / `.web.ts`), backups (`backup.ts` / `.web.ts`)
- `plugins/` — Expo config plugins (including widget actions)
- `tests/` — unit and Playwright end-to-end tests

## Privacy & limitations

- No analytics, accounts, or cloud sync; main data is unencrypted local storage (do not store passwords).
- Local reminders are capped at 60 pending notifications (max 40 task alerts; water schedules 7 days ahead and replenishes on launch).
- Android medication alerts use `SCHEDULE_EXACT_ALARM` (exact alarm permission).
- No Play Store submission or public release yet; iOS builds remain outstanding.
