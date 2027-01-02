import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, ArrowRight, RotateCcw } from 'lucide-react';
import type { DailyStat, HabitItem, Priority, TaskCategory, TaskItem, VocabCard } from '../types';
import { getLocalDateKey } from '../utils/dates';
import { Modal } from './Modal';

interface TodayTabProps {
  tasks: TaskItem[];
  habits: HabitItem[];
  dismissedRolloverDate: string | null;
  todayStats: DailyStat;
  wotd: VocabCard | undefined;
  dueQuestionsCount?: number;
  dueVocabCount?: number;
  onAddTask: (title: string, category: TaskCategory, priority: Priority, mins: number) => void;
  onToggleTask: (id: string) => void;
  onUpdateTask: (task: TaskItem) => void;
  onDeleteTask: (id: string) => void;
  onClearCompleted: () => void;
  onRolloverTasks: () => void;
  onDismissRollover: () => void;
  onToggleHabit: (id: string) => void;
  onAddHabit: (title: string, category: TaskCategory) => void;
  onDeleteHabit: (id: string) => void;
  onLogFocus: (mins: number, taskId?: string) => void;
  onGoToEnglish: () => void;
  onGoToInterview?: () => void;
}

const CATEGORIES: TaskCategory[] = ['DSA', 'System Design', 'Core CS', 'English', 'Project', 'General'];

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
  } catch {
    // Audio unavailable
  }
}

function getLast7DateKeys(): string[] {
  const keys: string[] = [];
  const d = new Date();
  d.setDate(d.getDate() - 6);
  for (let i = 0; i < 7; i++) {
    keys.push(getLocalDateKey(d));
    d.setDate(d.getDate() + 1);
  }
  return keys;
}

function computeHabitStreak(completedDates: string[]): number {
  const set = new Set(completedDates);
  const d = new Date();
  let count = 0;
  for (let i = 0; i < 365; i++) {
    const k = getLocalDateKey(d);
    if (set.has(k)) {
      count++;
    } else if (i !== 0) {
      break;
    }
    d.setDate(d.getDate() - 1);
  }
  return count;
}

export function TodayTab({
  tasks,
  habits,
  dismissedRolloverDate,
  todayStats,
  wotd,
  dueQuestionsCount = 0,
  dueVocabCount = 0,
  onAddTask,
  onToggleTask,
  onUpdateTask,
  onDeleteTask,
  onClearCompleted,
  onRolloverTasks,
  onDismissRollover,
  onToggleHabit,
  onAddHabit,
  onDeleteHabit,
  onLogFocus,
  onGoToEnglish,
  onGoToInterview,
}: TodayTabProps) {
  const todayKey = getLocalDateKey();
  const last7Keys = getLast7DateKeys();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskCategory>('DSA');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [mins, setMins] = useState(25);
  const [error, setError] = useState('');

  const [habitTitle, setHabitTitle] = useState('');
  const [habitCat, setHabitCat] = useState<TaskCategory>('DSA');

  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'done'>('all');
  const [catFilter, setCatFilter] = useState<'All' | TaskCategory>('All');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<TaskItem | null>(null);

  // Focus timer state
  const [presetMins, setPresetMins] = useState(25);
  const [presetLabel, setPresetLabel] = useState('Deep Focus');
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [linkedTaskId, setLinkedTaskId] = useState('');

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playChime();
          if (presetLabel !== 'Short Break') {
            onLogFocus(presetMins, linkedTaskId || undefined);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, presetLabel, presetMins, linkedTaskId, onLogFocus]);

  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((t) => t.done).length;
  const pct = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;

  // Unfinished tasks carried over from earlier dates
  const overdueTasks = tasks.filter((t) => !t.done && t.date < todayKey);
  const showRollover = overdueTasks.length > 0 && dismissedRolloverDate !== todayKey;

  const pOrder: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };
  const visibleTasks = tasks
    .filter((t) => {
      if (statusFilter === 'active' && t.done) return false;
      if (statusFilter === 'done' && !t.done) return false;
      if (catFilter !== 'All' && t.category !== catFilter) return false;
      const q = search.trim().toLowerCase();
      if (q && !t.title.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => (a.done !== b.done ? (a.done ? 1 : -1) : pOrder[a.priority] - pOrder[b.priority]));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) {
      setError('Please enter a short task description.');
      return;
    }
    setError('');
    onAddTask(clean, category, priority, Math.max(5, Math.min(240, mins || 25)));
    setTitle('');
  };

  const handleAddHabitSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = habitTitle.trim();
    if (!clean) return;
    onAddHabit(clean, habitCat);
    setHabitTitle('');
  };

  const habitsDoneToday = habits.filter((h) => h.completedDates.includes(todayKey)).length;
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const totalSecs = presetMins * 60;

  return (
    <div className="space-y-5">
      {/* Yesterday's Rollover Prompt */}
      {showRollover && (
        <div className="surface-card p-3.5 sm:px-4 flex flex-wrap items-center justify-between gap-3 border-[var(--primary)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <RotateCcw className="w-4 h-4 shrink-0 text-[var(--primary)]" aria-hidden="true" />
            <p className="text-xs sm:text-sm">
              <strong className="font-mono">{overdueTasks.length}</strong> unfinished task{overdueTasks.length === 1 ? '' : 's'} from earlier days. Move them to today?
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" className="btn-primary text-xs" onClick={onRolloverTasks}>
              Move to Today
            </button>
            <button type="button" className="btn-ghost text-xs" onClick={onDismissRollover}>
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* KPI Widget Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="surface-card p-4 space-y-2.5">
          <div className="flex items-center justify-between font-mono-label">
            <span className="text-[var(--muted)]">// Tasks</span>
            <span className="tabular font-semibold">{String(pct).padStart(2, '0')}%</span>
          </div>
          <p className="font-dot text-3xl font-bold tabular leading-none">{String(doneTasks).padStart(2, '0')}/{String(totalTasks).padStart(2, '0')}</p>
          <progress value={doneTasks} max={Math.max(1, totalTasks)} aria-label="Daily tasks completed" />
        </div>

        <div className="surface-card p-4 space-y-2.5">
          <div className="flex items-center justify-between font-mono-label">
            <span className="text-[var(--muted)]">// Focus</span>
            <span className="text-[var(--muted)]">90M</span>
          </div>
          <p className="font-dot text-3xl font-bold tabular leading-none">{String(todayStats.focusMins).padStart(2, '0')}M</p>
          <progress className="bar-chart2" value={Math.min(90, todayStats.focusMins)} max={90} aria-label="Daily focus minutes" />
        </div>

        <div className="surface-card p-4 space-y-2.5">
          <div className="flex items-center justify-between font-mono-label">
            <span className="text-[var(--muted)]">// English</span>
            <span className="text-[var(--muted)]">03</span>
          </div>
          <p className="font-dot text-3xl font-bold tabular leading-none">{String(todayStats.englishDrills).padStart(2, '0')}</p>
          <progress className="bar-success" value={Math.min(3, todayStats.englishDrills)} max={3} aria-label="Daily English drills" />
        </div>

        <div className="surface-card p-4 space-y-2.5">
          <div className="flex items-center justify-between font-mono-label">
            <span className="text-[var(--muted)]">// Prep</span>
            <span className="text-[var(--muted)]">03</span>
          </div>
          <p className="font-dot text-3xl font-bold tabular leading-none">{String(todayStats.interviewReviews).padStart(2, '0')}</p>
          <progress className="bar-warning" value={Math.min(3, todayStats.interviewReviews)} max={3} aria-label="Daily interview reviews" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4 min-w-0">
          {/* Recurring Daily Habits Widget */}
          <div className="surface-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono-label text-[var(--muted)]">// Daily Non-Negotiables</p>
                <h2 className="text-base font-semibold mt-0.5">Recurring Habits</h2>
              </div>
              <span className="badge badge-neutral tabular">
                {habitsDoneToday}/{habits.length} today
              </span>
            </div>

            <div className="space-y-2">
              {habits.map((h) => {
                const doneToday = h.completedDates.includes(todayKey);
                const streak = computeHabitStreak(h.completedDates);
                return (
                  <div
                    key={h.id}
                    className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg)] px-3 py-2 ${
                      doneToday ? 'opacity-80' : ''
                    }`}
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        className="task-check"
                        checked={doneToday}
                        onChange={() => onToggleHabit(h.id)}
                        aria-label={`Mark habit ${h.title} complete for today`}
                      />
                      <span className={`text-sm truncate ${doneToday ? 'line-through text-[var(--muted)]' : 'font-medium'}`}>
                        {h.title}
                      </span>
                    </label>

                    <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
                      {/* 7-day dot matrix habit history */}
                      <div className="flex items-center gap-1" title="Last 7 days" aria-hidden="true">
                        {last7Keys.map((dk) => {
                          const hit = h.completedDates.includes(dk);
                          return (
                            <span
                              key={dk}
                              className="inline-block w-2 h-2 rounded-full"
                              style={{
                                background: hit
                                  ? dk === todayKey
                                    ? 'var(--primary)'
                                    : 'var(--fg)'
                                  : 'var(--border)',
                              }}
                            />
                          );
                        })}
                      </div>
                      <span className="font-mono text-[11px] tabular text-[var(--muted)] w-8 text-right">
                        {streak}d
                      </span>
                      <button
                        type="button"
                        className="btn-ghost p-1 text-[var(--error)]"
                        onClick={() => onDeleteHabit(h.id)}
                        aria-label={`Delete habit ${h.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddHabitSubmit} className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="text"
                className="field-input flex-1 text-xs"
                value={habitTitle}
                onChange={(e) => setHabitTitle(e.target.value)}
                placeholder="Add a recurring daily habit (e.g., Read 10 pages)..."
                aria-label="New recurring habit"
              />
              <div className="flex items-center gap-2">
                <select
                  className="field-input text-xs sm:w-36"
                  value={habitCat}
                  onChange={(e) => setHabitCat(e.target.value as TaskCategory)}
                  aria-label="Habit category"
                >
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <button type="submit" className="btn-secondary text-xs shrink-0">
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </form>
          </div>

          {/* Add task form */}
          <div className="surface-card p-4 space-y-3">
            <h2 className="text-base font-semibold">Add a Task</h2>
            <form onSubmit={handleSubmit} className="space-y-3" noValidate>
              <div>
                <label htmlFor="task-title" className="sr-only">Task title</label>
                <input
                  id="task-title"
                  type="text"
                  className="field-input"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="e.g., Solve 2 Binary Search problems or practice STAR story..."
                />
                {error && <p className="text-xs text-[var(--error)] mt-1">{error}</p>}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label htmlFor="task-cat" className="block text-xs text-[var(--muted)] mb-1">Category</label>
                  <select id="task-cat" className="field-input" value={category} onChange={(e) => setCategory(e.target.value as TaskCategory)}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="task-prio" className="block text-xs text-[var(--muted)] mb-1">Priority</label>
                  <select id="task-prio" className="field-input" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="task-mins" className="block text-xs text-[var(--muted)] mb-1">Est. (min)</label>
                  <input id="task-mins" type="number" min={5} max={240} step={5} className="field-input tabular" value={mins} onChange={(e) => setMins(Number(e.target.value))} />
                </div>
                <div className="flex items-end">
                  <button type="submit" className="btn-primary w-full">
                    <Plus className="w-4 h-4" /> Add Task
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Checklist */}
          <div className="surface-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Today&apos;s Checklist</h2>
              <button type="button" className="btn-ghost text-xs" onClick={onClearCompleted}>
                Clear completed
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="search"
                className="field-input flex-1"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks..."
                aria-label="Search tasks"
              />
              <div className="flex items-center gap-1.5">
                {(['all', 'active', 'done'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className="chip capitalize"
                    aria-pressed={statusFilter === st}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {(['All', ...CATEGORIES] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  className="chip"
                  aria-pressed={catFilter === c}
                  onClick={() => setCatFilter(c)}
                >
                  {c === 'All' ? 'All Topics' : c}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {visibleTasks.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--muted)]">
                  No tasks match your filter. Add a task above or clear filters.
                </div>
              ) : (
                visibleTasks.map((t) => (
                  <div
                    key={t.id}
                    className={`flex items-start gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg)] px-3 py-2.5 ${
                      t.done ? 'opacity-65' : ''
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="task-check mt-0.5"
                      checked={t.done}
                      onChange={() => onToggleTask(t.id)}
                      aria-label={`Mark ${t.title} as ${t.done ? 'incomplete' : 'complete'}`}
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className={`text-sm font-medium leading-snug ${t.done ? 'line-through text-[var(--muted)]' : ''}`}>
                        {t.title}
                      </p>
                      {t.notes && <p className="text-xs text-[var(--muted)] break-words">{t.notes}</p>}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="badge badge-primary">{t.category}</span>
                        <span className={`badge ${t.priority === 'High' ? 'badge-error' : t.priority === 'Medium' ? 'badge-warning' : 'badge-neutral'}`}>
                          {t.priority}
                        </span>
                        <span className="text-xs text-[var(--muted)] tabular">{t.mins}m est</span>
                        {(t.focusMins ?? 0) > 0 && (
                          <span className="badge badge-success tabular">{t.focusMins}m focused</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button type="button" className="btn-ghost p-1.5" onClick={() => setEditing({ ...t })} aria-label={`Edit ${t.title}`}>
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" className="btn-ghost p-1.5 text-[var(--error)]" onClick={() => onDeleteTask(t.id)} aria-label={`Delete ${t.title}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right sidebar: Focus timer + Word of the day */}
        <div className="lg:col-span-4 space-y-4 min-w-0">
          <div className="surface-card p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Focus Timer</h2>
              <span className="badge badge-primary">{presetLabel}</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { mins: 25, label: 'Deep Focus' },
                { mins: 45, label: 'Coding Sprint' },
                { mins: 10, label: 'English Drill' },
                { mins: 5, label: 'Short Break' },
              ].map((p) => (
                <button
                  key={p.mins}
                  type="button"
                  className="chip"
                  aria-pressed={presetMins === p.mins}
                  onClick={() => {
                    setRunning(false);
                    setPresetMins(p.mins);
                    setPresetLabel(p.label);
                    setRemaining(p.mins * 60);
                  }}
                >
                  {p.mins}m
                </button>
              ))}
            </div>

            <div className="flex flex-col items-center py-2">
              <div className="relative flex items-center justify-center w-44 h-44">
                <svg className="w-44 h-44 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                  {Array.from({ length: 48 }).map((_, idx) => {
                    const angle = (idx / 48) * 360;
                    const activeCount = Math.round(((totalSecs ? remaining / totalSecs : 1)) * 48);
                    const isLit = idx < activeCount;
                    return (
                      <line
                        key={idx}
                        x1="60"
                        y1="8"
                        x2="60"
                        y2={idx % 12 === 0 ? '15' : '12.5'}
                        stroke={isLit ? (running ? 'var(--primary)' : 'var(--fg)') : 'var(--border)'}
                        strokeWidth={idx % 12 === 0 ? '2.4' : '1.8'}
                        strokeLinecap="round"
                        transform={`rotate(${angle} 60 60)`}
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center gap-1">
                  <span className="font-dot text-3xl font-bold tabular tracking-wider">{mm}:{ss}</span>
                  <span className="font-mono-label text-[var(--muted)] inline-flex items-center gap-1.5">
                    {running && <span className="ndot ndot-live" aria-hidden="true" />}
                    {running ? 'ACTIVE' : remaining === 0 ? 'DONE' : 'READY'}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="focus-task" className="block text-xs text-[var(--muted)] mb-1">Active task (logs focus mins)</label>
              <select
                id="focus-task"
                className="field-input text-xs"
                value={linkedTaskId}
                onChange={(e) => setLinkedTaskId(e.target.value)}
              >
                <option value="">— Unlinked session —</option>
                {tasks.filter((t) => !t.done).map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-primary flex-1"
                onClick={() => {
                  if (remaining === 0) setRemaining(presetMins * 60);
                  setRunning((r) => !r);
                }}
              >
                {running ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setRunning(false);
                  setRemaining(presetMins * 60);
                }}
              >
                Reset
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => onLogFocus(5, linkedTaskId || undefined)}
                aria-label="Log 5 minutes focus"
              >
                +5m
              </button>
            </div>
          </div>

          {/* Morning Briefing / Due Today Queue */}
          <div className="surface-card p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono-label text-[var(--muted)]">// Review Queue</p>
              <span className="badge badge-warning tabular">{dueQuestionsCount + dueVocabCount} due</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5 text-left hover:border-[var(--fg)] transition-colors cursor-pointer"
                onClick={onGoToInterview}
              >
                <span className="font-dot text-2xl font-bold tabular block">{String(dueQuestionsCount).padStart(2, '0')}</span>
                <span className="font-mono-label text-[var(--muted)]">Q&amp;As Due</span>
              </button>
              <button
                type="button"
                className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5 text-left hover:border-[var(--fg)] transition-colors cursor-pointer"
                onClick={onGoToEnglish}
              >
                <span className="font-dot text-2xl font-bold tabular block">{String(dueVocabCount).padStart(2, '0')}</span>
                <span className="font-mono-label text-[var(--muted)]">Words Due</span>
              </button>
            </div>
          </div>

          {wotd && (
            <div className="surface-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Word of the Day</h2>
                <button type="button" className="btn-ghost text-xs" onClick={onGoToEnglish}>
                  Practice <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-base font-semibold">{wotd.word}</span>
                  <span className="text-xs text-[var(--muted)]">{wotd.pos}</span>
                </div>
                <p className="text-xs text-[var(--muted)]">{wotd.meaning}</p>
                <p className="text-xs italic pt-1 border-t border-[var(--border-subtle)]">&ldquo;{wotd.example}&rdquo;</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Edit task modal */}
      <Modal open={!!editing} title="Edit Task" onClose={() => setEditing(null)}>
        {editing && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!editing.title.trim()) return;
              onUpdateTask({ ...editing, title: editing.title.trim() });
              setEditing(null);
            }}
          >
            <div>
              <label htmlFor="edit-title" className="block text-xs text-[var(--muted)] mb-1">Title</label>
              <input id="edit-title" className="field-input" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} required />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="edit-cat" className="block text-xs text-[var(--muted)] mb-1">Category</label>
                <select id="edit-cat" className="field-input" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value as TaskCategory })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="edit-prio" className="block text-xs text-[var(--muted)] mb-1">Priority</label>
                <select id="edit-prio" className="field-input" value={editing.priority} onChange={(e) => setEditing({ ...editing, priority: e.target.value as Priority })}>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-mins" className="block text-xs text-[var(--muted)] mb-1">Minutes</label>
                <input id="edit-mins" type="number" min={5} max={240} step={5} className="field-input tabular" value={editing.mins} onChange={(e) => setEditing({ ...editing, mins: Number(e.target.value) })} />
              </div>
            </div>
            <div>
              <label htmlFor="edit-notes" className="block text-xs text-[var(--muted)] mb-1">Notes</label>
              <textarea id="edit-notes" rows={2} className="field-input" value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="btn-primary">Save Changes</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
