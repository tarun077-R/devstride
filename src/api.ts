import type { AppState } from './types';

const STORAGE_KEY = 'devstride_state_v1';

export type SyncMode = 'server' | 'local';

export async function loadInitialState(
  createDefault: () => AppState
): Promise<{ state: AppState; mode: SyncMode }> {
  // Attempt Express backend API first
  try {
    const res = await fetch('/api/state', { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = (await res.json()) as { state: Partial<AppState> | null };
      if (data.state && typeof data.state === 'object') {
        return { state: mergeWithDefaults(data.state, createDefault()), mode: 'server' };
      }
      // Server reachable, initialize from localStorage if present or defaults
      const local = readLocal();
      const seed = local ? mergeWithDefaults(local, createDefault()) : createDefault();
      await persistToServer(seed);
      return { state: seed, mode: 'server' };
    }
  } catch {
    // Fallback cleanly to localStorage when backend isn't running
  }

  const local = readLocal();
  return {
    state: local ? mergeWithDefaults(local, createDefault()) : createDefault(),
    mode: 'local',
  };
}

export async function saveState(state: AppState, mode: SyncMode): Promise<void> {
  writeLocal(state);
  if (mode === 'server') {
    await persistToServer(state);
  }
}

export async function resetServerState(mode: SyncMode): Promise<void> {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  if (mode === 'server') {
    try {
      await fetch('/api/reset', { method: 'POST' });
    } catch {
      // ignore offline
    }
  }
}

async function persistToServer(state: AppState): Promise<void> {
  try {
    await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
  } catch {
    // Keep local copy safe
  }
}

function readLocal(): Partial<AppState> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<AppState>) : null;
  } catch {
    return null;
  }
}

function writeLocal(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

function mergeWithDefaults(parsed: Partial<AppState>, def: AppState): AppState {
  return {
    ...def,
    ...parsed,
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : def.tasks,
    vocab: Array.isArray(parsed.vocab) && parsed.vocab.length ? parsed.vocab : def.vocab,
    questions:
      Array.isArray(parsed.questions) && parsed.questions.length ? parsed.questions : def.questions,
    roadmap: Array.isArray(parsed.roadmap) && parsed.roadmap.length ? parsed.roadmap : def.roadmap,
    journal: Array.isArray(parsed.journal) ? parsed.journal : [],
    dailyStats:
      parsed.dailyStats && typeof parsed.dailyStats === 'object' ? parsed.dailyStats : def.dailyStats,
    grammarScore: parsed.grammarScore ?? def.grammarScore,
    ui: { ...def.ui, ...(parsed.ui ?? {}) },
  };
}
