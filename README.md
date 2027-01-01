# DevStride

Personal full-stack workspace for **daily task tracking**, **developer English fluency**, and **software developer interview preparation**.

## Tech Stack

- **Frontend:** React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Lucide Icons
- **Backend:** Node.js + Express 5 REST API (`server/index.js`) with atomic JSON file storage (`server/dataStore.js`) and automatic `localStorage` fallback for static-only hosting
- **Ready for Cloud:** Structured so persistence can be upgraded cleanly to Firebase Auth + Cloud Firestore and deployed on Google Cloud Run

## Features

1. **Today** — Daily KPI progress bars, task CRUD with search/category/priority filters, Pomodoro focus timer with audio chime, and Word of the Day.
2. **English** — 24 curated tech & interview vocabulary flashcards with pronunciation (`speechSynthesis`), custom word creator, grammar & senior-tone quiz drills, 2-minute speaking/writing studio, **automated filler-word & phrasing analyzer**, and interview phrasebook.
3. **Interview** — 36 curated Q&As across DSA, System Design, Core CS (OS/DBMS/Networking), OOP & Web, and Behavioral (STAR), with code snippets, English framing tips, personal notes, **Mock Quiz Mode** with 3-minute timer, custom question creator, and DSA pattern cheatsheet.
4. **Journal** — Daily reflection log (*Win*, *Learned*, *To Improve*, *Tomorrow's Priorities*) with inline English polish check and one-click push to Today's Tasks.
5. **Progress** — 7-day SVG activity chart + accessible data table, topic mastery breakdown bars, 4-week study roadmap, dark/light mode, and JSON backup import/export.

## Getting Started

```bash
# Install dependencies
npm install

# Run both Express API (port 8080) and Vite dev server (port 5173)
npm run dev
```

Open `http://localhost:5173`.

### Production Build & Start

```bash
npm run build
npm start
```

The Express server serves the built SPA from `dist/` and exposes the REST API at `http://localhost:8080/api`.

### Environment Variables

See [`.env.example`](.env.example).

- `PORT` — server port (default `8080`)
- `DEVSTRIDE_DATA_FILE` — optional path for local JSON persistence file (default `./data/devstride-state.json`)

## API Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/state` | Load full workspace state |
| `PUT` | `/api/state` | Save full workspace state |
| `GET` | `/api/tasks` | List tasks |
| `POST` | `/api/tasks` | Create a task |
| `PATCH` | `/api/tasks/:id` | Update a task |
| `DELETE` | `/api/tasks/:id` | Delete a task |
| `POST` | `/api/reset` | Reset backend state |

## Project Structure

```text
devstride/
├── server/
│   ├── index.js              # Express 5 API + SPA static server
│   └── dataStore.js          # Atomic JSON persistence layer
├── src/
│   ├── api.ts                # Typed API client with localStorage fallback
│   ├── types.ts              # Shared TypeScript interfaces
│   ├── index.css             # Tailwind v4 + light/dark design tokens
│   ├── data/                 # Vocab, Q&As, grammar drills, roadmap, seed state
│   ├── utils/                # Date/streak helpers & English fluency analyzer
│   └── components/           # Header, Today, English, Interview, Journal, Progress, Modal
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## License

MIT
