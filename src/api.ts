import type {
  AppState,
  DictionaryLookupResult,
  RedditFeedResponse,
} from './types';

const STORAGE_KEY = 'devstride_state_v1';

export type SyncMode = 'server' | 'local';

export async function loadInitialState(
  createDefault: () => AppState
): Promise<{ state: AppState; mode: SyncMode }> {
  try {
    const res = await fetch('/api/state', { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = (await res.json()) as { state: Partial<AppState> | null };
      if (data.state && typeof data.state === 'object') {
        return { state: mergeWithDefaults(data.state, createDefault()), mode: 'server' };
      }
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

// ---------- Free Dictionary API Lookup ----------
interface RawDictEntry {
  word?: string;
  phonetic?: string;
  phonetics?: Array<{ text?: string; audio?: string }>;
  meanings?: Array<{
    partOfSpeech?: string;
    definitions?: Array<{ definition?: string; example?: string }>;
    synonyms?: string[];
  }>;
  sourceUrls?: string[];
}

function normalizeDirectDictionary(rawEntries: RawDictEntry[], word: string): DictionaryLookupResult | null {
  const entry = rawEntries[0];
  if (!entry) return null;

  const phonetics = entry.phonetics ?? [];
  const ipa = entry.phonetic || phonetics.find((p) => p.text?.trim())?.text || '';
  const audios = phonetics.map((p) => p.audio?.trim() || '').filter(Boolean);
  const audioUrl =
    audios.find((u) => /-us\.mp3$/i.test(u)) ||
    audios.find((u) => /-uk\.mp3$/i.test(u)) ||
    audios[0] ||
    '';

  const meanings = (entry.meanings ?? []).map((m) => ({
    partOfSpeech: m.partOfSpeech || '',
    definitions: (m.definitions ?? []).slice(0, 3).map((d) => ({
      definition: d.definition || '',
      example: d.example || '',
    })),
    synonyms: (m.synonyms ?? []).slice(0, 6),
  }));

  const primary = meanings[0];
  const example = meanings.flatMap((m) => m.definitions).find((d) => d.example)?.example || '';
  const synonyms = [...new Set(meanings.flatMap((m) => m.synonyms))].slice(0, 6);

  return {
    word: entry.word || word,
    phonetic: ipa,
    audioUrl,
    partOfSpeech: primary?.partOfSpeech || '',
    meaning: primary?.definitions[0]?.definition || '',
    example,
    synonyms,
    meanings,
    sourceUrl: entry.sourceUrls?.[0] || '',
  };
}

export async function lookupDictionaryWord(rawWord: string): Promise<DictionaryLookupResult> {
  const word = rawWord.trim().toLowerCase();
  if (!word) {
    throw new Error('Enter a word to look up.');
  }

  // Try Express backend proxy first (adds caching & avoids browser quirks)
  try {
    const res = await fetch(`/api/dictionary/${encodeURIComponent(word)}`, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      return (await res.json()) as DictionaryLookupResult;
    }
    if (res.status === 404 || res.status === 400) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || `No dictionary entry found for "${word}".`);
    }
    // If proxy returns 5xx or isn't mounted (static preview), fall through to direct fetch
  } catch (err) {
    if (err instanceof Error && /no dictionary entry|valid english word/i.test(err.message)) {
      throw err;
    }
  }

  // Direct Free Dictionary API fallback (works directly in browser with CORS enabled)
  const direct = await fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`
  );
  if (direct.status === 404) {
    throw new Error(`No dictionary entry found for "${word}".`);
  }
  if (!direct.ok) {
    throw new Error(`Dictionary lookup failed (HTTP ${direct.status}).`);
  }
  const raw = (await direct.json()) as RawDictEntry[];
  const normalized = normalizeDirectDictionary(raw, word);
  if (!normalized) {
    throw new Error(`No dictionary entry found for "${word}".`);
  }
  return normalized;
}

// ---------- Reddit Feed ----------
export interface RedditFetchError extends Error {
  redditUrl?: string;
  upstreamStatus?: number;
}

export async function fetchRedditFeed(
  sub: string,
  sort: 'hot' | 'new' | 'top' = 'hot',
  limit = 12
): Promise<RedditFeedResponse> {
  const cleanSub = sub.trim().replace(/^r\//i, '');
  const params = new URLSearchParams({ sub: cleanSub, sort, limit: String(limit) });
  const res = await fetch(`/api/reddit?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      error?: string;
      redditUrl?: string;
      upstreamStatus?: number;
    };
    const err = new Error(
      body.error || `Could not load r/${cleanSub} (HTTP ${res.status}).`
    ) as RedditFetchError;
    err.redditUrl = body.redditUrl || `https://www.reddit.com/r/${encodeURIComponent(cleanSub)}/${sort}/`;
    err.upstreamStatus = body.upstreamStatus;
    throw err;
  }

  return (await res.json()) as RedditFeedResponse;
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
    habits: Array.isArray(parsed.habits) ? parsed.habits : def.habits,
    mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
    dismissedRolloverDate: parsed.dismissedRolloverDate ?? null,
    journal: Array.isArray(parsed.journal) ? parsed.journal : [],
    dailyStats:
      parsed.dailyStats && typeof parsed.dailyStats === 'object' ? parsed.dailyStats : def.dailyStats,
    grammarScore: parsed.grammarScore ?? def.grammarScore,
    ui: { ...def.ui, ...(parsed.ui ?? {}) },
  };
}
