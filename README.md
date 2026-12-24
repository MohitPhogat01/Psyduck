# Psyduck

Psyduck is a personal organizer for Android and iOS. Plan your day, remember where you put things, and keep notes and wishlists on your device. A browser preview is available for development.

Built with Expo SDK 58, React Native, Expo Router, and TypeScript.

## Getting started

Use Node.js 24 (see `.nvmrc`). From the repository root, install dependencies and launch the browser preview.

```sh
npm ci
npm run web
```

For mobile development, run `npm start` and open the project in a compatible development build. Use `npm run android` or `npm run ios` to target an emulator or simulator.

## Features

- **Today and Plans** — Capture tasks, set priorities, schedule recurring work, and carry unfinished tasks into next week.
- **My things** — Record where you put an item, down to the room or shelf. Update its location when you move it.
- **Saved** — Collect notes, links, and wishlist items. Track prices and mark purchases.
- **Reminders** — Schedule check-ins, task alerts, medication reminders, and water breaks. The browser preview saves preferences only.
- **My cycle** — Keep an encrypted journal separate from search, widgets, and backups. A read-only demo is available.
- **Psyduck chat** — Turn messages in English, Hindi, or Hinglish into entries you can review before saving.
- **Widgets and sharing** — View today's tasks on your home screen and save links from other apps with an installed native build.

## Data and privacy

Psyduck stores organizer entries locally without encryption. Avoid storing passwords in notes. Export or restore a JSON backup under **Settings → Privacy & data → Backup & restore**. Restoring a backup pauses reminders.

Chat sends messages to the configured service for processing. Keep provider keys on the server when using the shared backend.

## Optional chat setup

For a personal connection, add a Groq or Gemini key under **Settings → AI connection**. The native app uses secure storage. The browser keeps the key in memory for the session.

For a shared backend, copy `.env.ai.example` to `.env.ai.local` and configure provider credentials and a random access token. Run `npm run build:ai` and deploy the API export from `dist-ai/` with the server environment configured.

Copy `.env.client.example` to `.env.local`. Set the HTTPS endpoint and match the client token to `AI_ACCESS_TOKEN`. Anyone with the app bundle can extract the shared token. Use this configuration only for private builds.

## Development

```sh
npm run typecheck
npm run lint
npm test
```

Install Chromium and build the browser preview before running the end-to-end suite.

```sh
npx playwright install chromium
npm run build:web
npm run test:e2e
```

Run `npm run build:check` to verify Android and iOS bundle exports. Test notification delivery, widgets, sharing, and biometrics on physical devices.

Android build profiles in `eas.json` include `preview` for a universal APK, `preview-arm64` for ARM64 devices, and `production` for a Play Store bundle.

## License

[MIT](LICENSE)
