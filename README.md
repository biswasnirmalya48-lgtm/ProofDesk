# Proofdesk

A warm editorial research agent workspace. Ask a complex research question and Proofdesk plans the investigation, gathers real sources from the web, and writes a cited report you can read, follow up on, and save to your cloud library.

## What it does

- **Ask a research question.** Anything complex you want to understand, compare, or verify. You can include links to pages you want read.
- **Review the plan first.** Before searching, Proofdesk lists the angles and sections it plans to cover. Tweak or approve them, or skip straight to running.
- **Watch it gather real sources.** As it searches the web, reads pages, and runs analysis, you see each step and source link live.
- **Get a clean, cited report.** It writes a structured report with clickable links backing up the claims, and lets you ask follow-up questions right below it.
- **Everything saves to your account.** Reports, plans, and follow-ups stay organized in your private cloud library. Pin, search, print, copy, or export them anytime.

## Tech stack

- Frontend: React 19, TypeScript, Vite, Tailwind CSS
- Backend: Express (Node/tsx), Google GenAI SDK (Gemini)
- Auth and storage: Firebase Authentication (Google sign-in) and Cloud Firestore
- Research tools: Google Search grounding, URL context, code execution

## Getting started

### Prerequisites

- Node.js 20+
- A Gemini API key
- A Firebase project with Google sign-in and Firestore enabled

### Install

```bash
npm install
```

### Configure

1. Copy `.env.example` to `.env` and set `GEMINI_API_KEY`.
2. Update `firebase-applet-config.json` with your Firebase project config (or use the one already present).
3. Set `APP_URL` in `.env` if you need self-referential links or OAuth callbacks.

### Run locally

```bash
npm run dev
```

This starts the Express server with Vite middleware on the default port.

### Build

```bash
npm run build
npm start
```

## Scripts

- `npm run dev` — start the dev server
- `npm run build` — build the client
- `npm start` — run the built server
- `npm run lint` — type-check with TypeScript

## Project structure

```
src/
  components/   UI pieces (landing, workspace, plan card, trace panel, report)
  hooks/        React hooks
  lib/          Firebase client and API helpers
  utils/        Research helpers and tests
  types.ts      Shared types and schema limits
server.ts       Express server, auth, research endpoints
```

## License

MIT. See [LICENSE](./LICENSE).