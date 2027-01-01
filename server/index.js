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

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'devstride-api', timestamp: new Date().toISOString() });
});

// Full workspace state sync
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

// Dedicated task endpoints (useful for future integrations or direct API calls)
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

// Centralized error handler
app.use((err, _req, res, _next) => {
  console.error('[DevStride API Error]', err);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, HOST, () => {
  console.log(`DevStride server running at http://localhost:${PORT}`);
});
