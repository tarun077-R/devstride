# DevStride

Minimalist **Nothing OS**-inspired full-stack workspace for **daily task tracking**, **developer English fluency**, **live Reddit interview updates**, and **software developer interview preparation**.

## Tech Stack

- **Frontend:** React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Lucide Icons
  - Typography: `Doto` (dot-matrix display), `Inter` (clean body), `JetBrains Mono` (labels & counters)
- **Backend:** Node.js + Express 5 REST API (`server/index.js`) with atomic JSON file storage (`server/dataStore.js`), **Free Dictionary API** proxy + caching, **Reddit feed proxy** (optional OAuth), and automatic `localStorage` fallback
- **Ready for Cloud:** Clean architecture ready to upgrade to Firebase Auth + Cloud Firestore and deploy on Google Cloud Run

## Features

1. **Today** — Dot-matrix KPI widgets with segmented progress bars, task CRUD with search/category/priority filters, circular-checkbox checklist, Pomodoro focus timer with audio chime & pulsing live indicator, and Word of the Day.
2. **English** — Live **Free Dictionary API** lookup + real MP3 audio pronunciation, 24 curated tech & interview flashcards, custom word auto-fill creator, **Pronunciation Practice Studio** (29 tricky dev words, interview sentences, and sound-confusion drills + My Vocab Deck + Custom text, slow/normal audio, `en-US`/`en-IN`/`en-GB` Web Speech API check, DP word-by-word diff & coaching tips), 10 grammar drills, 2-minute speaking/writing studio, **automated filler-word & phrasing analyzer**, and interview phrasebook.
3. **Interview** — 36 curated Q&As across DSA, System Design, Core CS (OS/DBMS/Networking), OOP & Web, and Behavioral (STAR), with code snippets, English framing tips, personal notes, **Mock Quiz Mode** with 3-minute timer, custom question creator, and DSA pattern cheatsheet.
4. **Feed (Reddit)** — Browse `r/leetcode`, `r/developersIndia`, `r/cscareerquestions`, `r/systemdesign`, `r/EnglishLearning`, or any custom subreddit (`hot` / `new` / `top`), with one-click save to Today's Tasks or Interview Study Bank.
5. **Journal** — Daily reflection log (*Win*, *Learned*, *To Improve*, *Tomorrow's Priorities*) with inline English polish check and one-click push to Today's Tasks.
6. **Progress** — 7-day SVG activity chart + accessible data table, topic mastery breakdown bars, 4-week study roadmap, OLED dark/light paper toggle, and JSON backup import/export.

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
