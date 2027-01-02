import { useCallback, useEffect, useState } from 'react';
import type {
  AppState,
  DsaProblem,
  InterviewQuestion,
  JournalEntry,
  MasteryStatus,
  Priority,
  RoadmapItem,
  TabId,
  TaskCategory,
  TaskItem,
  ToastMessage,
  VocabCard,
} from './types';
import { createDefaultState } from './data/defaultState';
import { loadInitialState, resetServerState, saveState, type SyncMode } from './api';
import { calculateStreak, getLocalDateKey, uid } from './utils/dates';
import { computeNextReview, isDueToday, type ReviewGrade } from './utils/spacedRepetition';
import { Header } from './components/Header';
import { TodayTab } from './components/TodayTab';
import { EnglishTab } from './components/EnglishTab';
import { InterviewTab } from './components/InterviewTab';
import { FeedTab } from './components/FeedTab';
import { JournalTab } from './components/JournalTab';
import { ProgressTab } from './components/ProgressTab';

function ensureStat(stats: AppState['dailyStats'], key = getLocalDateKey()) {
  const existing = stats[key] ?? {
    focusMins: 0,
    englishDrills: 0,
    interviewReviews: 0,
    tasksCompleted: 0,
  };
  return { ...stats, [key]: { ...existing } };
}

export default function App() {
  const [state, setState] = useState<AppState>(() => createDefaultState());
  const [syncMode, setSyncMode] = useState<SyncMode>('local');
  const [loaded, setLoaded] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isDark, setIsDark] = useState<boolean>(true);

  const pushToast = useCallback((text: string, variant: ToastMessage['variant'] = 'info') => {
    const id = uid('toast');
    setToasts((prev) => [...prev, { id, text, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    let active = true;
    loadInitialState(createDefaultState).then(({ state: initial, mode }) => {
      if (!active) return;
      setState(initial);
      setSyncMode(mode);
      if (initial.ui.theme === 'dark') setIsDark(true);
      else if (initial.ui.theme === 'light') setIsDark(false);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    if (!loaded) return;
    const t = window.setTimeout(() => {
      void saveState(state, syncMode);
    }, 200);
    return () => window.clearTimeout(t);
  }, [state, syncMode, loaded]);

  const update = useCallback((fn: (prev: AppState) => AppState) => {
    setState((prev) => fn(prev));
  }, []);

  const todayKey = getLocalDateKey();
  const todayStats = state.dailyStats[todayKey] ?? {
    focusMins: 0,
    englishDrills: 0,
    interviewReviews: 0,
    tasksCompleted: 0,
  };
  const streak = calculateStreak(state.dailyStats);
  const wotd = state.vocab[Math.floor(Date.now() / 86400000) % state.vocab.length];

  const handleToggleTheme = () => {
    setIsDark((d) => {
      const next = !d;
      update((s) => ({ ...s, ui: { ...s.ui, theme: next ? 'dark' : 'light' } }));
      return next;
    });
  };

  const handleSelectTab = (tab: TabId) => {
    update((s) => ({ ...s, ui: { ...s.ui, activeTab: tab } }));
  };

  const handleAddTask = (title: string, category: TaskCategory, priority: Priority, mins: number) => {
    const task: TaskItem = {
      id: uid('t'),
      title,
      category,
      priority,
      mins,
      done: false,
      notes: '',
      date: getLocalDateKey(),
      completedAt: null,
    };
    update((s) => ({ ...s, tasks: [task, ...s.tasks] }));
    pushToast('Task added to your checklist.', 'success');
  };

  const handleToggleTask = (id: string) => {
    update((s) => {
      const target = s.tasks.find((t) => t.id === id);
      if (!target) return s;
      const done = !target.done;
      const dailyStats = ensureStat(s.dailyStats);
      const today = dailyStats[getLocalDateKey()];
      if (done) {
        today.tasksCompleted += 1;
        pushToast(`Completed: ${target.title}`, 'success');
      } else if (target.completedAt === getLocalDateKey() && today.tasksCompleted > 0) {
        today.tasksCompleted -= 1;
      }
      return {
        ...s,
        dailyStats,
        tasks: s.tasks.map((t) =>
          t.id === id ? { ...t, done, completedAt: done ? getLocalDateKey() : null } : t
        ),
      };
    });
  };

  const handleUpdateTask = (updated: TaskItem) => {
    update((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === updated.id ? updated : t)),
    }));
    pushToast('Task updated.', 'success');
  };

  const handleDeleteTask = (id: string) => {
    update((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));
    pushToast('Task removed.');
  };

  const handleClearCompleted = () => {
    const count = state.tasks.filter((t) => t.done).length;
    if (!count) {
      pushToast('No completed tasks to clear.');
      return;
    }
    if (!window.confirm(`Clear ${count} completed task${count > 1 ? 's' : ''}?`)) return;
    update((s) => ({ ...s, tasks: s.tasks.filter((t) => !t.done) }));
    pushToast(`Cleared ${count} completed task${count > 1 ? 's' : ''}.`, 'success');
  };

  const handleLogFocus = useCallback((mins: number, taskId?: string) => {
    update((s) => {
      const dailyStats = ensureStat(s.dailyStats);
      dailyStats[getLocalDateKey()].focusMins += mins;
      const tasks = taskId
        ? s.tasks.map((t) =>
            t.id === taskId ? { ...t, focusMins: (t.focusMins ?? 0) + mins } : t
          )
        : s.tasks;
      return { ...s, dailyStats, tasks };
    });
    pushToast(
      taskId ? `Logged +${mins}m focus to task.` : `Logged +${mins} min focus time.`,
      'success'
    );
  }, [update, pushToast]);

  const handleRolloverTasks = () => {
    const today = getLocalDateKey();
    let moved = 0;
    update((s) => ({
      ...s,
      dismissedRolloverDate: today,
      tasks: s.tasks.map((t) => {
        if (!t.done && t.date < today) {
          moved++;
          return { ...t, date: today };
        }
        return t;
      }),
    }));
    if (moved > 0) pushToast(`Moved ${moved} unfinished task${moved > 1 ? 's' : ''} to today.`, 'success');
  };

  const handleToggleHabit = (id: string) => {
    const today = getLocalDateKey();
    update((s) => {
      const habit = s.habits.find((h) => h.id === id);
      if (!habit) return s;
      const already = habit.completedDates.includes(today);
      const nextDates = already
        ? habit.completedDates.filter((d) => d !== today)
        : [...habit.completedDates, today];
      if (!already) pushToast(`Habit done: ${habit.title}`, 'success');
      return {
        ...s,
        habits: s.habits.map((h) => (h.id === id ? { ...h, completedDates: nextDates } : h)),
      };
    });
  };

  const handleAddHabit = (title: string, category: TaskCategory) => {
    update((s) => ({
      ...s,
      habits: [...s.habits, { id: uid('h'), title, category, completedDates: [] }],
    }));
    pushToast('Daily habit added.', 'success');
  };

  const handleDeleteHabit = (id: string) => {
    update((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== id) }));
    pushToast('Habit removed.');
  };

  const handleRecordMistake = useCallback((term: string, kind: 'pronunciation' | 'phrasing', tip: string) => {
    const clean = term.trim().toLowerCase();
    if (!clean || clean.length < 2) return;
    const today = getLocalDateKey();
    update((s) => {
      const idx = s.mistakes.findIndex(
        (m) => m.term.toLowerCase() === clean && m.kind === kind
      );
      if (idx >= 0) {
        const next = [...s.mistakes];
        const existing = next[idx];
        next[idx] = {
          ...existing,
          hits: existing.hits + 1,
          clearStreak: 0,
          cleared: false,
          lastSeen: today,
          tip: tip || existing.tip,
        };
        return { ...s, mistakes: next };
      }
      return {
        ...s,
        mistakes: [
          {
            id: uid('m'),
            term: term.trim(),
            kind,
            tip,
            hits: 1,
            clearStreak: 0,
            lastSeen: today,
            cleared: false,
          },
          ...s.mistakes,
        ],
      };
    });
  }, [update]);

  const handleAdvanceMistake = (id: string) => {
    update((s) => ({
      ...s,
      mistakes: s.mistakes.map((m) => {
        if (m.id !== id) return m;
        const streak = Math.min(3, m.clearStreak + 1);
        const cleared = streak >= 3;
        if (cleared) pushToast(`Cleared "${m.term}" from Mistakes Notebook!`, 'success');
        return { ...m, clearStreak: streak, cleared };
      }),
    }));
  };

  const handleClearMistakeTerms = useCallback((terms: string[]) => {
    if (!terms.length) return;
    const set = new Set(terms.map((t) => t.trim().toLowerCase()));
    update((s) => ({
      ...s,
      mistakes: s.mistakes.map((m) => {
        if (m.cleared || m.kind !== 'pronunciation' || !set.has(m.term.toLowerCase())) return m;
        const nextStreak = Math.min(3, m.clearStreak + 1);
        return { ...m, clearStreak: nextStreak, cleared: nextStreak >= 3 };
      }),
    }));
  }, [update]);

  const handleDeleteMistake = (id: string) => {
    update((s) => ({ ...s, mistakes: s.mistakes.filter((m) => m.id !== id) }));
    pushToast('Removed from Mistakes Notebook.');
  };

  const handleToggleMastered = (id: string) => {
    update((s) => {
      const target = s.vocab.find((v) => v.id === id);
      if (!target) return s;
      const nextMastered = !target.mastered;
      const dailyStats = ensureStat(s.dailyStats);
      if (nextMastered) {
        dailyStats[getLocalDateKey()].englishDrills += 1;
        pushToast(`Mastered "${target.word}"!`, 'success');
      }
      return {
        ...s,
        dailyStats,
        vocab: s.vocab.map((v) => (v.id === id ? { ...v, mastered: nextMastered } : v)),
      };
    });
  };

  const handleAddVocab = (card: Omit<VocabCard, 'id' | 'mastered'>) => {
    update((s) => ({
      ...s,
      vocab: [{ ...card, id: uid('v'), mastered: false }, ...s.vocab],
      ui: { ...s.ui, vocabFilter: 'all', vocabIndex: 0 },
    }));
    pushToast(`Added "${card.word}" to your deck.`, 'success');
  };

  const handleUpdateVocab = (updated: VocabCard) => {
    update((s) => ({
      ...s,
      vocab: s.vocab.map((v) => (v.id === updated.id ? updated : v)),
    }));
  };

  const handleReviewQuestion = (id: string, grade: ReviewGrade) => {
    const today = getLocalDateKey();
    update((s) => {
      const target = s.questions.find((q) => q.id === id);
      if (!target) return s;
      const nextSrs = computeNextReview(target.srs, grade, today);
      const nextStatus: MasteryStatus =
        grade === 'again' ? 'new' : grade === 'good' ? 'reviewing' : 'confident';
      const dailyStats = ensureStat(s.dailyStats);
      dailyStats[today].interviewReviews += 1;
      pushToast(`Next review in ${nextSrs.intervalDays}d (${nextSrs.nextReviewDate}).`, 'success');
      return {
        ...s,
        dailyStats,
        questions: s.questions.map((q) =>
          q.id === id ? { ...q, status: nextStatus, srs: nextSrs } : q
        ),
      };
    });
  };

  const handleSetQuestionStatus = (id: string, status: MasteryStatus) => {
    update((s) => {
      const prev = s.questions.find((q) => q.id === id);
      const dailyStats = ensureStat(s.dailyStats);
      if (prev && prev.status !== status) dailyStats[getLocalDateKey()].interviewReviews += 1;
      const grade: ReviewGrade = status === 'confident' ? 'easy' : status === 'reviewing' ? 'good' : 'again';
      return {
        ...s,
        dailyStats,
        questions: s.questions.map((q) =>
          q.id === id ? { ...q, status, srs: computeNextReview(q.srs, grade) } : q
        ),
      };
    });
  };

  const handleAddQuestion = (q: Omit<InterviewQuestion, 'id' | 'status' | 'notes'>) => {
    update((s) => ({
      ...s,
      questions: [{ ...q, id: uid('q'), status: 'new', notes: '' }, ...s.questions],
    }));
    pushToast('Custom interview question saved!', 'success');
  };

  const handleAddDsaProblem = (p: Omit<DsaProblem, 'id'>) => {
    update((s) => ({
      ...s,
      dsaProblems: [{ ...p, id: uid('dsa') }, ...s.dsaProblems],
    }));
    pushToast(`Logged "${p.title}".`, 'success');
  };

  const handleUpdateDsaProblem = (updated: DsaProblem) => {
    update((s) => ({
      ...s,
      dsaProblems: s.dsaProblems.map((p) => (p.id === updated.id ? updated : p)),
    }));
    pushToast(
      updated.revisitDate ? `Scheduled revisit for ${updated.revisitDate}.` : `Marked "${updated.title}" solved.`,
      'success'
    );
  };

  const handleDeleteDsaProblem = (id: string) => {
    update((s) => ({
      ...s,
      dsaProblems: s.dsaProblems.filter((p) => p.id !== id),
    }));
    pushToast('Problem removed from log.');
  };

  const handleAddDsaProblemToTasks = (p: DsaProblem) => {
    handleAddTask(`Re-solve DSA: ${p.title} (${p.pattern})`, 'DSA', p.difficulty === 'Hard' ? 'High' : 'Medium', p.timeMins || 25);
  };

  const handleSaveJournal = (entry: Omit<JournalEntry, 'id'>) => {
    update((s) => {
      const idx = s.journal.findIndex((j) => j.date === entry.date);
      const journal = [...s.journal];
      if (idx >= 0) journal[idx] = { ...entry, id: journal[idx].id };
      else journal.unshift({ ...entry, id: uid('j') });
      const dailyStats = ensureStat(s.dailyStats);
      dailyStats[getLocalDateKey()].englishDrills += 1;
      return { ...s, journal, dailyStats };
    });
    pushToast('Journal entry saved & English drill counted!', 'success');
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devstride-backup-${getLocalDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Backup exported.', 'success');
  };

  const handleImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<AppState>;
        if (!parsed || !Array.isArray(parsed.tasks)) throw new Error('Invalid JSON');
        setState({ ...createDefaultState(), ...parsed });
        pushToast('Backup imported successfully!', 'success');
      } catch {
        pushToast('Invalid backup JSON file.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleReset = async () => {
    if (!window.confirm('Reset all DevStride data back to starter templates?')) return;
    await resetServerState(syncMode);
    setState(createDefaultState());
    pushToast('Workspace reset to starter data.');
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        activeTab={state.ui.activeTab}
        onSelectTab={handleSelectTab}
        streak={streak}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        syncMode={syncMode}
        onExport={handleExport}
        onImport={handleImport}
        onReset={() => void handleReset()}
      />

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-5 flex-1">
        <div role="tabpanel" id={`panel-${state.ui.activeTab}`} aria-labelledby={`tab-${state.ui.activeTab}`}>
          {state.ui.activeTab === 'today' && (
            <TodayTab
              tasks={state.tasks}
              habits={state.habits}
              dismissedRolloverDate={state.dismissedRolloverDate}
              todayStats={todayStats}
              wotd={wotd}
              dueQuestionsCount={state.questions.filter((q) => isDueToday(q.srs)).length}
              dueVocabCount={state.vocab.filter((v) => !v.mastered && isDueToday(v.srs)).length}
              onAddTask={handleAddTask}
              onToggleTask={handleToggleTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onClearCompleted={handleClearCompleted}
              onRolloverTasks={handleRolloverTasks}
              onDismissRollover={() => update((s) => ({ ...s, dismissedRolloverDate: getLocalDateKey() }))}
              onToggleHabit={handleToggleHabit}
              onAddHabit={handleAddHabit}
              onDeleteHabit={handleDeleteHabit}
              onLogFocus={handleLogFocus}
              onGoToEnglish={() => handleSelectTab('english')}
              onGoToInterview={() => handleSelectTab('interview')}
            />
          )}

          {state.ui.activeTab === 'english' && (
            <EnglishTab
              vocab={state.vocab}
              mistakes={state.mistakes}
              vocabFilter={state.ui.vocabFilter}
              vocabIndex={state.ui.vocabIndex}
              promptIndex={state.ui.promptIndex}
              grammarIndex={state.ui.grammarIndex}
              grammarScore={state.grammarScore}
              onChangeVocabFilter={(vocabFilter) => update((s) => ({ ...s, ui: { ...s.ui, vocabFilter, vocabIndex: 0 } }))}
              onChangeVocabIndex={(vocabIndex) => update((s) => ({ ...s, ui: { ...s.ui, vocabIndex } }))}
              onToggleMastered={handleToggleMastered}
              onAddVocab={handleAddVocab}
              onUpdateVocab={handleUpdateVocab}
              onNextPrompt={() => update((s) => ({ ...s, ui: { ...s.ui, promptIndex: s.ui.promptIndex + 1 } }))}
              onAnswerGrammar={(ok) =>
                update((s) => {
                  const dailyStats = ensureStat(s.dailyStats);
                  dailyStats[getLocalDateKey()].englishDrills += 1;
                  return {
                    ...s,
                    dailyStats,
                    grammarScore: { correct: s.grammarScore.correct + (ok ? 1 : 0), total: s.grammarScore.total + 1 },
                  };
                })
              }
              onNextGrammar={() => update((s) => ({ ...s, ui: { ...s.ui, grammarIndex: s.ui.grammarIndex + 1 } }))}
              onResetGrammar={() => update((s) => ({ ...s, grammarScore: { correct: 0, total: 0 }, ui: { ...s.ui, grammarIndex: 0 } }))}
              onLogEnglishDrill={() => {
                update((s) => {
                  const dailyStats = ensureStat(s.dailyStats);
                  dailyStats[getLocalDateKey()].englishDrills += 1;
                  return { ...s, dailyStats };
                });
                pushToast('English drill logged for today!', 'success');
              }}
              onLogPronunciation={(label, score) => {
                update((s) => {
                  const dailyStats = ensureStat(s.dailyStats);
                  dailyStats[getLocalDateKey()].englishDrills += 1;
                  return { ...s, dailyStats };
                });
                pushToast(`Clear pronunciation (${score}%) on "${label}" — logged!`, 'success');
              }}
              onRecordMistake={handleRecordMistake}
              onAdvanceMistake={handleAdvanceMistake}
              onClearMistakeTerms={handleClearMistakeTerms}
              onDeleteMistake={handleDeleteMistake}
            />
          )}

          {state.ui.activeTab === 'interview' && (
            <InterviewTab
              questions={state.questions}
              dsaProblems={state.dsaProblems}
              onSetStatus={handleSetQuestionStatus}
              onReviewQuestion={handleReviewQuestion}
              onUpdateNotes={(id, notes) =>
                update((s) => ({
                  ...s,
                  questions: s.questions.map((q) => (q.id === id ? { ...q, notes } : q)),
                }))
              }
              onAddQuestion={handleAddQuestion}
              onAddQuestionToTasks={(q) =>
                handleAddTask(
                  `Study: ${q.title}`,
                  q.cat === 'OOP & Web' || q.cat === 'Behavioral' ? 'General' : q.cat,
                  'Medium',
                  20
                )
              }
              onAddDsaProblem={handleAddDsaProblem}
              onUpdateDsaProblem={handleUpdateDsaProblem}
              onDeleteDsaProblem={handleDeleteDsaProblem}
              onAddDsaProblemToTasks={handleAddDsaProblemToTasks}
            />
          )}

          {state.ui.activeTab === 'feed' && (
            <FeedTab
              onAddPostToTask={(title, category, notes) => {
                const task: TaskItem = {
                  id: uid('t'),
                  title,
                  category,
                  priority: 'Medium',
                  mins: 15,
                  done: false,
                  notes,
                  date: getLocalDateKey(),
                  completedAt: null,
                };
                update((s) => ({ ...s, tasks: [task, ...s.tasks] }));
                pushToast('Saved Reddit post to Today’s Tasks.', 'success');
              }}
              onSavePostAsQuestion={handleAddQuestion}
            />
          )}

          {state.ui.activeTab === 'journal' && (
            <JournalTab
              entries={state.journal}
              onSaveEntry={handleSaveJournal}
              onDeleteEntry={(id) => {
                update((s) => ({ ...s, journal: s.journal.filter((j) => j.id !== id) }));
                pushToast('Journal entry deleted.');
              }}
              onSendPrioritiesToTasks={(lines) => {
                lines.forEach((line) => handleAddTask(line, 'General', 'Medium', 25));
              }}
            />
          )}

          {state.ui.activeTab === 'progress' && (
            <ProgressTab
              dailyStats={state.dailyStats}
              vocab={state.vocab}
              questions={state.questions}
              roadmap={state.roadmap}
              onToggleRoadmap={(id) =>
                update((s) => ({
                  ...s,
                  roadmap: s.roadmap.map((r) => (r.id === id ? { ...r, done: !r.done } : r)),
                }))
              }
              onPushRoadmapToTask={(item: RoadmapItem) => {
                const isEng = /english|vocab|grammar/i.test(item.title);
                handleAddTask(item.title, isEng ? 'English' : 'DSA', 'High', 30);
              }}
            />
          )}
        </div>
      </main>

      {/* Toast Notifications */}
      <div role="region" aria-label="Notifications" className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-xs pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto rounded-lg border border-[var(--border)] bg-[var(--card)] px-3.5 py-2.5 text-xs shadow-lg"
            style={{
              borderLeftWidth: 3,
              borderLeftColor:
                t.variant === 'success'
                  ? 'var(--success)'
                  : t.variant === 'error'
                  ? 'var(--error)'
                  : t.variant === 'warning'
                  ? 'var(--warning)'
                  : 'var(--primary)',
            }}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
