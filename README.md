# National Health Wallet - NHW (Graduation Project)

A digital health wallet for Egypt: patients carry their medical file, medications,
glucose log and documents; doctors access records through a dual-OTP + face-verification
flow. This repository holds the web app and the API backend. The Android app lives in
this same repository family (Capacitor wrapper around the same web app).

> This is a student graduation project running on demo data. No real patient data,
> no real OTP codes and no face photos/prints are included in this repository.

## Stack

- `nhwsrv.js` - Node.js API server (no framework) + static file host.
- `api/index.js` - Vercel serverless entry wrapping the same server.
- `nhwdb.js` - storage layer: Postgres (Neon) when `DATABASE_URL` is set, JSON file otherwise.
- `public/` - the web app (vanilla JS/CSS, Arabic-first, RTL).
- `data/seed_data.json` - demo seed data (mock patients/doctors with placeholder codes).

## Run locally

```bash
npm install
npm start        # serves API + web app on http://localhost:3000
```

Without `DATABASE_URL` the server stores data in `data/store.json` (git-ignored),
seeded from `data/seed_data.json` on first run.

## Deploy (Vercel)

```bash
npx vercel login
npx vercel --prod
```

Environment variables (set in the Vercel project, never in the repo):

- `DATABASE_URL` - Postgres connection string (e.g. Neon). Required for persistent storage.
- `NHW_DEV_CODE` - enables the developer area (`/dev.html`). Without it the area is disabled.
- `GEMINI_MODELS` - optional comma-separated model list for the AI assistant.

Demo doctor/patient codes are managed from the developer area and are not part of this repo.

## Project structure notes

- Face matching runs on-device; the server stores digital face prints only (no photos
  are returned by any endpoint).
- `state` API calls require a valid credential; unauthenticated calls get a minimal
  demo payload.
