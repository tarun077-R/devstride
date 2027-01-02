# DevStride

Minimalist **Nothing OS**-inspired full-stack, installable PWA workspace for **daily task tracking**, **developer English fluency**, **live tech & interview feeds**, and **software developer interview preparation**.

## Tech Stack

- **Frontend:** React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Lucide Icons + Installable PWA (`manifest.webmanifest`, `icon.svg`, offline `sw.js`)
  - Typography: bundled `Doto Variable` (dot-matrix display), `Inter Variable` (clean body), `JetBrains Mono Variable` (labels & counters)
- **Backend:** Node.js + Express 5 REST API (`server/index.js`) with atomic JSON file storage (`server/dataStore.js`), **Free Dictionary API** proxy + caching, **zero-key live feeds** (`LeetCode Daily`, `Hacker News`, `Dev.to`), **Reddit feed proxy** (optional OAuth), and automatic `localStorage` fallback
- **Ready for Cloud:** Clean architecture ready to upgrade to Firebase Auth + Cloud Firestore and deploy on Google Cloud Run

## Features

1. **Today** — Morning Briefing widget showing SM-2 reviews due today, **recurring daily habits** checklist, **yesterday's unfinished task rollover prompt**, dot-matrix KPI widgets with segmented progress bars, task CRUD with search/category/priority filters, circular-checkbox checklist, **per-task focus minute tracking** linked to the Pomodoro timer with audio chime & pulsing live indicator, and Word of the Day.
2. **English** — Live **Free Dictionary API** lookup + real MP3 audio pronunciation, 24 curated tech & interview flashcards, custom word auto-fill creator, **Pronunciation Practice Studio** (29 tricky dev words, interview sentences, and sound-confusion drills + My Vocab Deck + Custom text, slow/normal audio, `en-US`/`en-IN`/`en-GB` Web Speech API check, live studio condenser mic VU visualizer, DP word-by-word diff & coaching tips), **Everyday Work & Life Roleplay Cards** (8 scenarios with countdown timer, sentence starters, phrasing upgrades, and revealable sample responses), auto-collected **Mistakes Notebook** (tracks pronunciation misses and filler/phrasing slips until cleared across 3 consecutive clean reps), 10 grammar drills, 2-minute speaking/writing studio, **automated filler-word & phrasing analyzer**, and interview phrasebook.
3. **Interview** — 36 curated Q&As across DSA, System Design, Core CS (OS/DBMS/Networking), OOP & Web, and Behavioral (STAR), with **SM-2 spaced repetition review queue** (`Due Today` filter, `Again` / `Good` / `Easy` scheduling), code snippets, English framing tips, personal notes, **Mock Quiz Mode** with 3-minute timer, custom question creator, **DSA Problem Log** (clickable pattern stats with segmented progress bars, difficulty/status filters, and `+3d` / `+7d` / `+30d` revisit reminders), and DSA pattern cheatsheet.
4. **Feed (Zero-Key + Reddit)** — Live zero-key feeds from **LeetCode Daily Challenge**, **Hacker News**, and **Dev.to** alongside Reddit (`r/leetcode`, `r/developersIndia`, `r/cscareerquestions`, `r/systemdesign`, `r/EnglishLearning`, or any custom subreddit), with one-click save to Today's Tasks or Interview Study Bank.
5. **Journal** — Daily reflection log (*Win*, *Learned*, *To Improve*, *Tomorrow's Priorities*) with inline English polish check and one-click push to Today's Tasks.
6. **Progress** — 7-day SVG activity chart + accessible data table, topic mastery breakdown bars, 4-week study roadmap, OLED dark/light paper toggle, and JSON backup import/export.
7. **Installable PWA** — Web app manifest, minimalist Nothing OS SVG icon, and offline-capable service worker registered in production builds.

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

### Production Build & Start

```bash
npm run build
npm start
```

### Environment Variables

See [`.env.example`](.env.example).

- `PORT` — server port (default `8080`)
- `DEVSTRIDE_DATA_FILE` — optional path for local JSON persistence file (default `./data/devstride-state.json`)
- `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, `REDDIT_USER_AGENT` — optional free Reddit OAuth app credentials (`https://www.reddit.com/prefs/apps`, choose **script** app) so `/api/reddit` works reliably from cloud/server IPs where Reddit blocks unauthenticated requests.

## API Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check + Reddit OAuth status |
| `GET` | `/api/dictionary/:word` | Free Dictionary API lookup (1h cached, IPA + audio URL) |
| `GET` | `/api/feeds/leetcode-daily` | Zero-key LeetCode Daily Challenge proxy |
| `GET` | `/api/feeds/hn` | Zero-key Hacker News top stories proxy |
| `GET` | `/api/feeds/devto` | Zero-key Dev.to articles proxy |
| `GET` | `/api/reddit?sub=&sort=&limit=` | Reddit feed proxy (10m cached, OAuth or public JSON) |
| `GET` | `/api/state` | Load full workspace state |
| `PUT` | `/api/state` | Save full workspace state |
| `GET` | `/api/tasks` | List tasks |
| `POST` | `/api/tasks` | Create a task |
| `PATCH` | `/api/tasks/:id` | Update a task |
| `DELETE` | `/api/tasks/:id` | Delete a task |
| `POST` | `/api/reset` | Reset backend state |

## License

MIT
