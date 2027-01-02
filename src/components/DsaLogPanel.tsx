import { useState, type FormEvent } from 'react';
import { Plus, ExternalLink, Trash2, Check } from 'lucide-react';
import type { Difficulty, DsaProblem } from '../types';
import { getLocalDateKey } from '../utils/dates';
import { addDaysToDateKey } from '../utils/spacedRepetition';

interface DsaLogPanelProps {
  problems: DsaProblem[];
  onAdd: (p: Omit<DsaProblem, 'id'>) => void;
  onUpdate: (p: DsaProblem) => void;
  onDelete: (id: string) => void;
  onAddToTasks: (p: DsaProblem) => void;
}

const PATTERNS = [
  'Arrays & Hashing',
  'Two Pointers',
  'Sliding Window',
  'Stack / Monotonic Stack',
  'Binary Search',
  'Linked List',
  'Trees / BST',
  'Heap / Priority Queue',
  'Graphs (BFS / DFS)',
  'Dynamic Programming',
  'Greedy',
  'Backtracking',
  'Trie / Union-Find',
];

export function DsaLogPanel({
  problems,
  onAdd,
  onUpdate,
  onDelete,
  onAddToTasks,
}: DsaLogPanelProps) {
  const today = getLocalDateKey();

  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<DsaProblem['platform']>('LeetCode');
  const [pattern, setPattern] = useState('Sliding Window');
  const [difficulty, setDifficulty] = useState<Difficulty>('Medium');
  const [status, setStatus] = useState<DsaProblem['status']>('Solved');
  const [timeMins, setTimeMins] = useState(25);
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');

  const [filter, setFilter] = useState<'All' | 'Due' | 'Solved' | 'Hint Needed' | 'Revisit'>('All');
  const [search, setSearch] = useState('');

  const isDue = (p: DsaProblem) => Boolean(p.revisitDate && p.revisitDate <= today);

  const dueCount = problems.filter(isDue).length;
  const easyCount = problems.filter((p) => p.difficulty === 'Easy').length;
  const medCount = problems.filter((p) => p.difficulty === 'Medium').length;
  const hardCount = problems.filter((p) => p.difficulty === 'Hard').length;

  const patternStats = Array.from(
    problems.reduce((map, p) => {
      const entry = map.get(p.pattern) ?? { count: 0, solved: 0 };
      entry.count += 1;
      if (p.status === 'Solved') entry.solved += 1;
      map.set(p.pattern, entry);
      return map;
    }, new Map<string, { count: number; solved: number }>())
  ).sort((a, b) => b[1].count - a[1].count);

  const visible = problems.filter((p) => {
    if (filter === 'Due' && !isDue(p)) return false;
    if (filter !== 'All' && filter !== 'Due' && p.status !== filter) return false;
    const q = search.trim().toLowerCase();
    if (q && !p.title.toLowerCase().includes(q) && !p.pattern.toLowerCase().includes(q)) return false;
    return true;
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd({
      title: title.trim(),
      platform,
      pattern,
      difficulty,
      status,
      timeMins: Math.max(5, Math.min(240, timeMins || 25)),
      url: url.trim(),
      notes: notes.trim(),
      solvedAt: today,
      revisitDate: status === 'Solved' ? null : addDaysToDateKey(today, 3),
    });
    setTitle('');
    setUrl('');
    setNotes('');
  };

  return (
    <div className="space-y-4">
      {/* Mini KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="surface-card p-3.5 space-y-1">
          <span className="font-mono-label text-[var(--muted)]">// Logged</span>
          <p className="font-dot text-2xl font-bold tabular">{String(problems.length).padStart(2, '0')}</p>
        </div>
        <div className="surface-card p-3.5 space-y-1">
          <span className="font-mono-label text-[var(--muted)]">// Revisit Due</span>
          <p className="font-dot text-2xl font-bold tabular text-[var(--primary)]">{String(dueCount).padStart(2, '0')}</p>
        </div>
        <div className="surface-card p-3.5 space-y-1">
          <span className="font-mono-label text-[var(--muted)]">// Easy / Med</span>
          <p className="font-dot text-2xl font-bold tabular">{easyCount} / {medCount}</p>
        </div>
        <div className="surface-card p-3.5 space-y-1">
          <span className="font-mono-label text-[var(--muted)]">// Hard</span>
          <p className="font-dot text-2xl font-bold tabular">{String(hardCount).padStart(2, '0')}</p>
        </div>
      </div>

      {/* Pattern Stats */}
      {patternStats.length > 0 && (
        <div className="surface-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono-label text-[var(--muted)]">// Pattern Stats</p>
            {search && (
              <button type="button" className="btn-ghost text-[10px] py-0.5 px-2" onClick={() => setSearch('')}>
                Clear filter
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {patternStats.map(([name, stat]) => {
              const active = search.trim().toLowerCase() === name.toLowerCase();
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setSearch(active ? '' : name)}
                  className={`text-left rounded-lg border p-2.5 transition-colors cursor-pointer space-y-1.5 ${
                    active
                      ? 'border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_8%,transparent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg)] hover:border-[var(--border)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium truncate">{name}</span>
                    <span className="font-mono text-[10px] text-[var(--muted)] tabular shrink-0">
                      {stat.solved}/{stat.count}
                    </span>
                  </div>
                  <progress
                    value={stat.solved}
                    max={stat.count}
                    className="w-full"
                    aria-label={`${name} solved rate`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Log Form */}
      <div className="surface-card p-4 space-y-3">
        <p className="font-mono-label text-[var(--muted)]">// Log Solved Problem</p>
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              className="field-input sm:col-span-2"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Problem title (e.g., Valid Parentheses, LRU Cache)..."
              required
              aria-label="Problem title"
            />
            <select className="field-input" value={platform} onChange={(e) => setPlatform(e.target.value as DsaProblem['platform'])} aria-label="Platform">
              <option value="LeetCode">LeetCode</option>
              <option value="GFG">GFG</option>
              <option value="Codeforces">Codeforces</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <select className="field-input text-xs" value={pattern} onChange={(e) => setPattern(e.target.value)} aria-label="DSA pattern">
              {PATTERNS.map((pt) => <option key={pt} value={pt}>{pt}</option>)}
            </select>
            <select className="field-input text-xs" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)} aria-label="Difficulty">
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
            <select className="field-input text-xs" value={status} onChange={(e) => setStatus(e.target.value as DsaProblem['status'])} aria-label="Status">
              <option value="Solved">Solved Clean</option>
              <option value="Hint Needed">Hint Needed</option>
              <option value="Revisit">Revisit Soon</option>
            </select>
            <input type="number" min={5} max={240} step={5} className="field-input text-xs tabular" value={timeMins} onChange={(e) => setTimeMins(Number(e.target.value))} aria-label="Minutes spent" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input type="url" className="field-input text-xs" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Problem URL (optional)" aria-label="Problem URL" />
            <input type="text" className="field-input text-xs" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Key trick / mistake to remember..." aria-label="Key takeaway" />
            <button type="submit" className="btn-primary text-xs">
              <Plus className="w-4 h-4" /> Log Problem
            </button>
          </div>
        </form>
      </div>

      {/* Filters & List */}
      <div className="surface-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2 justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'Due', 'Hint Needed', 'Revisit', 'Solved'] as const).map((f) => (
              <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f === 'Due' ? `Due (${dueCount})` : f}
              </button>
            ))}
          </div>
          <input
            type="search"
            className="field-input text-xs sm:w-56"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name or pattern..."
            aria-label="Filter DSA problems"
          />
        </div>

        <div className="space-y-2">
          {visible.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--muted)]">
              No problems match this filter.
            </div>
          ) : (
            visible.map((p) => {
              const due = isDue(p);
              return (
                <div key={p.id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg)] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {p.url ? (
                          <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold hover:underline inline-flex items-center gap-1">
                            {p.title} <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="text-sm font-semibold">{p.title}</span>
                        )}
                        <span className={`badge ${p.difficulty === 'Hard' ? 'badge-error' : p.difficulty === 'Medium' ? 'badge-warning' : 'badge-neutral'}`}>
                          {p.difficulty}
                        </span>
                        <span className="badge badge-primary">{p.pattern}</span>
                        <span className={`badge ${p.status === 'Solved' ? 'badge-success' : 'badge-warning'}`}>
                          {p.status}
                        </span>
                        {due && <span className="badge badge-error">Revisit Due</span>}
                      </div>
                      {p.notes && <p className="text-xs text-[var(--muted)]">{p.notes}</p>}
                    </div>

                    <span className="font-mono text-[11px] text-[var(--muted)] tabular shrink-0">
                      {p.platform} · {p.timeMins}m
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-subtle)]">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="font-mono-label text-[var(--muted)] mr-1">Re-solve:</span>
                      {[3, 7, 30].map((d) => (
                        <button
                          key={d}
                          type="button"
                          className="btn-ghost text-[10px] py-0.5 px-2"
                          onClick={() => onUpdate({ ...p, status: 'Revisit', revisitDate: addDaysToDateKey(today, d) })}
                        >
                          +{d}d
                        </button>
                      ))}
                      {p.status !== 'Solved' && (
                        <button
                          type="button"
                          className="btn-ghost text-[10px] py-0.5 px-2"
                          onClick={() => onUpdate({ ...p, status: 'Solved', revisitDate: null })}
                        >
                          <Check className="w-3 h-3" /> Solved
                        </button>
                      )}
                      {p.revisitDate && !due && (
                        <span className="font-mono text-[10px] text-[var(--muted)] ml-1 tabular">
                          Due {p.revisitDate}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button type="button" className="btn-ghost text-[10px] py-0.5 px-2" onClick={() => onAddToTasks(p)}>
                        + Task
                      </button>
                      <button type="button" className="btn-ghost p-1 text-[var(--error)]" onClick={() => onDelete(p.id)} aria-label={`Delete ${p.title}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
