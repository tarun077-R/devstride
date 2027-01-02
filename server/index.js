import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readState, writeState, deleteState } from './dataStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '../dist');

const app = express();
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Simple in-memory TTL cache to respect upstream rate limits
const cache = new Map();
function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}
function setCached(key, value, ttlMs) {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

// ---------- Health ----------
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'devstride-api',
    redditOAuthConfigured: Boolean(process.env.REDDIT_CLIENT_ID && process.env.REDDIT_CLIENT_SECRET),
    timestamp: new Date().toISOString(),
  });
});

// ---------- Free Dictionary API Proxy ----------
function normalizeDictionaryPayload(rawEntries, requestedWord) {
  const entry = Array.isArray(rawEntries) ? rawEntries[0] : null;
  if (!entry) return null;

  const phonetics = Array.isArray(entry.phonetics) ? entry.phonetics : [];
  const ipa =
    entry.phonetic ||
    phonetics.find((p) => typeof p?.text === 'string' && p.text.trim())?.text ||
    '';

  // Prefer US pronunciation MP3 when available, else first valid audio URL
  const audioCandidates = phonetics
    .map((p) => (typeof p?.audio === 'string' ? p.audio.trim() : ''))
    .filter(Boolean);
  const audioUrl =
    audioCandidates.find((u) => /-us\.mp3$/i.test(u)) ||
    audioCandidates.find((u) => /-uk\.mp3$/i.test(u)) ||
    audioCandidates[0] ||
    '';

  const meanings = (Array.isArray(entry.meanings) ? entry.meanings : []).map((m) => {
    const defs = (Array.isArray(m.definitions) ? m.definitions : []).slice(0, 3).map((d) => ({
      definition: d.definition || '',
      example: d.example || '',
    }));
    return {
      partOfSpeech: m.partOfSpeech || '',
      definitions: defs,
      synonyms: (Array.isArray(m.synonyms) ? m.synonyms : []).slice(0, 6),
    };
  });

  const primaryMeaning = meanings[0];
  const example =
    meanings.flatMap((m) => m.definitions).find((d) => d.example)?.example || '';
  const allSynonyms = [...new Set(meanings.flatMap((m) => m.synonyms))].slice(0, 6);

  return {
    word: entry.word || requestedWord,
    phonetic: ipa,
    audioUrl,
    partOfSpeech: primaryMeaning?.partOfSpeech || '',
    meaning: primaryMeaning?.definitions[0]?.definition || '',
    example,
    synonyms: allSynonyms,
    meanings,
    sourceUrl: Array.isArray(entry.sourceUrls) ? entry.sourceUrls[0] || '' : '',
  };
}

app.get('/api/dictionary/:word', async (req, res, next) => {
  try {
    const word = String(req.params.word || '').trim().toLowerCase();
    if (!word || !/^[a-z][a-z\s'-]{0,60}$/i.test(word)) {
      return res.status(400).json({ error: 'Please enter a valid English word.' });
    }

    const cacheKey = `dict:${word}`;
    const hit = getCached(cacheKey);
    if (hit) {
      return res.json({ ...hit, cached: true });
    }

    const upstream = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
      { signal: AbortSignal.timeout(8000) }
    );

    if (upstream.status === 404) {
      return res.status(404).json({ error: `No dictionary entry found for "${word}".` });
    }
    if (!upstream.ok) {
      return res.status(502).json({ error: `Dictionary service returned HTTP ${upstream.status}.` });
    }

    const raw = await upstream.json();
    const normalized = normalizeDictionaryPayload(raw, word);
    if (!normalized) {
      return res.status(404).json({ error: `No dictionary entry found for "${word}".` });
    }

    setCached(cacheKey, normalized, 60 * 60 * 1000); // 1 hour
    res.json({ ...normalized, cached: false });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      return res.status(504).json({ error: 'Dictionary lookup timed out.' });
    }
    next(err);
  }
});

// ---------- Reddit Feed Proxy (Optional OAuth + Public JSON) ----------
const ALLOWED_SORTS = new Set(['hot', 'new', 'top']);
const REDDIT_USER_AGENT =
  process.env.REDDIT_USER_AGENT || 'DevStride/1.0 (personal interview & English study app)';

let redditTokenCache = { token: null, expiresAt: 0 };

async function getRedditOAuthToken() {
  const clientId = process.env.REDDIT_CLIENT_ID;
  const clientSecret = process.env.REDDIT_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  if (redditTokenCache.token && Date.now() < redditTokenCache.expiresAt) {
    return redditTokenCache.token;
  }

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const res = await fetch('https://www.reddit.com/api/v1/access_token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': REDDIT_USER_AGENT,
    },
    body: new URLSearchParams({ grant_type: 'client_credentials' }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`Reddit OAuth token failed with HTTP ${res.status}`);
  }
  const data = await res.json();
  redditTokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + Math.max(60, (data.expires_in || 3600) - 60) * 1000,
  };
  return redditTokenCache.token;
}

app.get('/api/reddit', async (req, res, next) => {
  try {
    const sub = String(req.query.sub || 'leetcode').trim();
    const sortRaw = String(req.query.sort || 'hot').toLowerCase();
    const sort = ALLOWED_SORTS.has(sortRaw) ? sortRaw : 'hot';
    const limit = Math.max(3, Math.min(25, Number(req.query.limit) || 12));

    if (!/^[A-Za-z0-9_]{2,25}$/.test(sub)) {
      return res.status(400).json({ error: 'Invalid subreddit name.' });
    }

    const cacheKey = `reddit:${sub.toLowerCase()}:${sort}:${limit}`;
    const hit = getCached(cacheKey);
    if (hit) {
      return res.json({ ...hit, cached: true });
    }

    const token = await getRedditOAuthToken().catch(() => null);
    const url = token
      ? `https://oauth.reddit.com/r/${encodeURIComponent(sub)}/${sort}?limit=${limit}&raw_json=1`
      : `https://www.reddit.com/r/${encodeURIComponent(sub)}/${sort}.json?limit=${limit}&raw_json=1`;

    const headers = {
      'User-Agent': REDDIT_USER_AGENT,
      Accept: 'application/json',
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const upstream = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(8000),
    });

    if (upstream.status === 403 || upstream.status === 429) {
      return res.status(503).json({
        error: `Reddit blocked unauthenticated requests (HTTP ${upstream.status}). Add REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET in .env (from reddit.com/prefs/apps) for reliable server-side access, or open r/${sub} directly on Reddit.`,
        upstreamStatus: upstream.status,
        subreddit: sub,
        redditUrl: `https://www.reddit.com/r/${encodeURIComponent(sub)}/${sort}/`,
        oauthConfigured: Boolean(token),
      });
    }

    if (upstream.status === 404) {
      return res.status(404).json({ error: `Subreddit r/${sub} was not found.` });
    }
    if (!upstream.ok) {
      return res.status(502).json({ error: `Reddit returned HTTP ${upstream.status}.` });
    }

    const data = await upstream.json();
    const children = Array.isArray(data?.data?.children) ? data.data.children : [];
    const posts = children
      .map((c) => c?.data)
      .filter((p) => p && !p.stickied && p.title)
      .map((p) => ({
        id: String(p.id),
        title: String(p.title),
        author: String(p.author || 'unknown'),
        subreddit: String(p.subreddit || sub),
        score: Number(p.score || 0),
        numComments: Number(p.num_comments || 0),
        createdUtc: Number(p.created_utc || 0),
        permalink: `https://www.reddit.com${p.permalink || ''}`,
        externalUrl: p.is_self ? '' : String(p.url || ''),
        flair: String(p.link_flair_text || ''),
        selftext: String(p.selftext || '').trim().slice(0, 260),
      }));

    const payload = {
      subreddit: sub,
      sort,
      source: token ? 'oauth' : 'public-json',
      fetchedAt: new Date().toISOString(),
      posts,
    };

    setCached(cacheKey, payload, 10 * 60 * 1000); // 10 minutes
    res.json({ ...payload, cached: false });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      return res.status(504).json({ error: 'Reddit request timed out.' });
    }
    next(err);
  }
});

// ---------- Zero-Key Live Feeds: LeetCode Daily, Hacker News, Dev.to ----------
app.get('/api/feeds/leetcode-daily', async (_req, res, next) => {
  try {
    const cacheKey = 'feed:leetcode-daily';
    const hit = getCached(cacheKey);
    if (hit) return res.json({ ...hit, cached: true });

    const upstream = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': REDDIT_USER_AGENT },
      body: JSON.stringify({
        query: `{ activeDailyCodingChallengeQuestion { date link question { title difficulty acRate topicTags { name } } } }`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) {
      return res.status(502).json({ error: `LeetCode returned HTTP ${upstream.status}.` });
    }
    const json = await upstream.json();
    const challenge = json?.data?.activeDailyCodingChallengeQuestion;
    if (!challenge?.question) {
      return res.status(502).json({ error: 'Could not parse LeetCode daily challenge.' });
    }

    const payload = {
      date: challenge.date,
      title: challenge.question.title,
      difficulty: challenge.question.difficulty,
      acRate: Number((challenge.question.acRate ?? 0).toFixed(1)),
      url: `https://leetcode.com${challenge.link}`,
      tags: (challenge.question.topicTags || []).map((t) => t.name),
      fetchedAt: new Date().toISOString(),
    };
    setCached(cacheKey, payload, 60 * 60 * 1000); // 1h
    res.json({ ...payload, cached: false });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      return res.status(504).json({ error: 'LeetCode request timed out.' });
    }
    next(err);
  }
});

app.get('/api/feeds/hn', async (req, res, next) => {
  try {
    const limit = Math.max(4, Math.min(20, Number(req.query.limit) || 12));
    const cacheKey = `feed:hn:${limit}`;
    const hit = getCached(cacheKey);
    if (hit) return res.json({ ...hit, cached: true });

    const idsRes = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json', {
      signal: AbortSignal.timeout(8000),
    });
    if (!idsRes.ok) {
      return res.status(502).json({ error: `Hacker News returned HTTP ${idsRes.status}.` });
    }
    const ids = (await idsRes.json()).slice(0, limit);
    const items = await Promise.all(
      ids.map(async (id) => {
        try {
          const r = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, {
            signal: AbortSignal.timeout(6000),
          });
          return r.ok ? r.json() : null;
        } catch {
          return null;
        }
      })
    );

    const posts = items
      .filter((item) => item && item.title)
      .map((item) => ({
        id: String(item.id),
        title: String(item.title),
        author: String(item.by || 'unknown'),
        score: Number(item.score || 0),
        numComments: Number(item.descendants || 0),
        createdUtc: Number(item.time || 0),
        url: String(item.url || `https://news.ycombinator.com/item?id=${item.id}`),
        discussionUrl: `https://news.ycombinator.com/item?id=${item.id}`,
      }));

    const payload = { source: 'hacker-news', fetchedAt: new Date().toISOString(), posts };
    setCached(cacheKey, payload, 10 * 60 * 1000); // 10m
    res.json({ ...payload, cached: false });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      return res.status(504).json({ error: 'Hacker News request timed out.' });
    }
    next(err);
  }
});

app.get('/api/feeds/devto', async (req, res, next) => {
  try {
    const rawTag = String(req.query.tag || 'interview').trim().toLowerCase();
    const tag = /^[a-z0-9]{2,30}$/.test(rawTag) ? rawTag : 'interview';
    const limit = Math.max(4, Math.min(20, Number(req.query.limit) || 10));
    const cacheKey = `feed:devto:${tag}:${limit}`;
    const hit = getCached(cacheKey);
    if (hit) return res.json({ ...hit, cached: true });

    const upstream = await fetch(
      `https://dev.to/api/articles?tag=${encodeURIComponent(tag)}&per_page=${limit}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!upstream.ok) {
      return res.status(502).json({ error: `Dev.to returned HTTP ${upstream.status}.` });
    }
    const items = await upstream.json();
    const posts = (Array.isArray(items) ? items : []).map((a) => ({
      id: String(a.id),
      title: String(a.title || ''),
      author: String(a.user?.name || a.user?.username || 'unknown'),
      description: String(a.description || '').slice(0, 220),
      url: String(a.url || ''),
      readingTime: Number(a.reading_time_minutes || 0),
      reactions: Number(a.positive_reactions_count || 0),
      comments: Number(a.comments_count || 0),
      publishedAt: String(a.published_at || ''),
      tags: Array.isArray(a.tag_list) ? a.tag_list.slice(0, 4) : [],
    }));

    const payload = { source: 'devto', tag, fetchedAt: new Date().toISOString(), posts };
    setCached(cacheKey, payload, 15 * 60 * 1000); // 15m
    res.json({ ...payload, cached: false });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      return res.status(504).json({ error: 'Dev.to request timed out.' });
    }
    next(err);
  }
});

// ---------- Workspace State Persistence ----------
app.get('/api/state', async (_req, res, next) => {
  try {
    const state = await readState(null);
    res.json({ state });
  } catch (err) {
    next(err);
  }
});

app.put('/api/state', async (req, res, next) => {
  try {
    const nextState = req.body;
    if (!nextState || typeof nextState !== 'object' || !Array.isArray(nextState.tasks)) {
      return res.status(400).json({ error: 'Invalid workspace state payload.' });
    }
    await writeState(nextState);
    res.json({ ok: true, updatedAt: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
});

app.get('/api/tasks', async (_req, res, next) => {
  try {
    const state = await readState(null);
    res.json({ tasks: state?.tasks ?? [] });
  } catch (err) {
    next(err);
  }
});

app.post('/api/tasks', async (req, res, next) => {
  try {
    const { title, category = 'General', priority = 'Medium', mins = 25, notes = '', date } = req.body || {};
    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'Task title is required.' });
    }
    const state = (await readState({ version: 1, tasks: [] })) || { version: 1, tasks: [] };
    const newTask = {
      id: `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      category,
      priority,
      mins: Math.max(5, Math.min(240, Number(mins) || 25)),
      done: false,
      notes: String(notes || ''),
      date: date || new Date().toISOString().slice(0, 10),
      completedAt: null,
    };
    state.tasks = [newTask, ...(state.tasks || [])];
    await writeState(state);
    res.status(201).json({ task: newTask });
  } catch (err) {
    next(err);
  }
});

app.patch('/api/tasks/:id', async (req, res, next) => {
  try {
    const state = await readState(null);
    if (!state || !Array.isArray(state.tasks)) {
      return res.status(404).json({ error: 'Workspace state not initialized.' });
    }
    const task = state.tasks.find((t) => t.id === req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const allowed = ['title', 'category', 'priority', 'mins', 'done', 'notes', 'completedAt'];
    for (const key of allowed) {
      if (req.body && Object.hasOwn(req.body, key)) {
        task[key] = req.body[key];
      }
    }
    await writeState(state);
    res.json({ task });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/tasks/:id', async (req, res, next) => {
  try {
    const state = await readState(null);
    if (!state || !Array.isArray(state.tasks)) {
      return res.status(404).json({ error: 'Workspace state not initialized.' });
    }
    const before = state.tasks.length;
    state.tasks = state.tasks.filter((t) => t.id !== req.params.id);
    if (state.tasks.length === before) {
      return res.status(404).json({ error: 'Task not found.' });
    }
    await writeState(state);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.post('/api/reset', async (_req, res, next) => {
  try {
    await deleteState();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Serve built Vite SPA in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('[DevStride API Error]', err);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, HOST, () => {
  console.log(`DevStride server running at http://localhost:${PORT}`);
});
