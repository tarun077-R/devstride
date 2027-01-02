import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Plus, Shuffle, Code2 } from 'lucide-react';
import type { Difficulty, DsaProblem, InterviewQuestion, MasteryStatus, QuestionCategory } from '../types';
import { DSA_PATTERNS } from '../data/drills';
import { getLocalDateKey } from '../utils/dates';
import {
  computeNextReview,
  formatIntervalLabel,
  isDueToday,
  type ReviewGrade,
} from '../utils/spacedRepetition';
import { Modal } from './Modal';
import { DsaLogPanel } from './DsaLogPanel';

interface InterviewTabProps {
  questions: InterviewQuestion[];
  dsaProblems: DsaProblem[];
  onSetStatus: (id: string, status: MasteryStatus) => void;
  onReviewQuestion: (id: string, grade: ReviewGrade) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onAddQuestion: (q: Omit<InterviewQuestion, 'id' | 'status' | 'notes'>) => void;
  onAddQuestionToTasks: (q: InterviewQuestion) => void;
  onAddDsaProblem: (p: Omit<DsaProblem, 'id'>) => void;
  onUpdateDsaProblem: (p: DsaProblem) => void;
  onDeleteDsaProblem: (id: string) => void;
  onAddDsaProblemToTasks: (p: DsaProblem) => void;
}

const CATS: Array<'All' | QuestionCategory> = ['All', 'DSA', 'System Design', 'Core CS', 'OOP & Web', 'Behavioral'];

function renderInlineMarkdown(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={i}
          className="px-1 py-0.5 rounded bg-[var(--code-bg)] text-[var(--code-fg)] border border-[var(--border-subtle)] text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function InterviewTab({
  questions,
  dsaProblems,
  onSetStatus,
  onReviewQuestion,
  onUpdateNotes,
  onAddQuestion,
  onAddQuestionToTasks,
  onAddDsaProblem,
  onUpdateDsaProblem,
  onDeleteDsaProblem,
  onAddDsaProblemToTasks,
}: InterviewTabProps) {
  const [view, setView] = useState<'qa' | 'dsa'>('qa');
  const [cat, setCat] = useState<'All' | QuestionCategory>('All');
  const [diff, setDiff] = useState<'All' | Difficulty>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | MasteryStatus>('All');
  const [dueOnly, setDueOnly] = useState(false);
  const [search, setSearch] = useState('');

  const [mockMode, setMockMode] = useState(false);
  const [mockQId, setMockQId] = useState<string | null>(null);
  const [mockRevealed, setMockRevealed] = useState(false);
  const [mockSecs, setMockSecs] = useState(180);
  const [mockRunning, setMockRunning] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState<QuestionCategory>('DSA');
  const [newDiff, setNewDiff] = useState<Difficulty>('Medium');
  const [newAnswer, setNewAnswer] = useState('');
  const [newTip, setNewTip] = useState('');

  useEffect(() => {
    if (!mockRunning) return;
    const id = window.setInterval(() => {
      setMockSecs((prev) => {
        if (prev <= 1) {
          setMockRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mockRunning]);

  const dueCount = questions.filter((q) => isDueToday(q.srs)).length;
  const today = getLocalDateKey();
  const dsaDueCount = dsaProblems.filter((p) => p.revisitDate && p.revisitDate <= today).length;

  const filtered = questions.filter((q) => {
    if (dueOnly && !isDueToday(q.srs)) return false;
    if (cat !== 'All' && q.cat !== cat) return false;
    if (diff !== 'All' && q.diff !== diff) return false;
    if (statusFilter !== 'All' && q.status !== statusFilter) return false;
    const s = search.trim().toLowerCase();
    if (s && !q.title.toLowerCase().includes(s) && !q.answer.toLowerCase().includes(s) && !q.cat.toLowerCase().includes(s)) {
      return false;
    }
    return true;
  });

  const confidentCount = questions.filter((q) => q.status === 'confident').length;
  const reviewCount = questions.filter((q) => q.status === 'reviewing').length;

  const pickNextMock = () => {
    if (!filtered.length) {
      setMockQId(null);
      return;
    }
    const duePool = filtered.filter((q) => isDueToday(q.srs));
    const pool = duePool.length ? duePool : filtered.filter((q) => q.status !== 'confident');
    const src = pool.length ? pool : filtered;
    const others = src.filter((q) => q.id !== mockQId);
    const next = (others.length ? others : src)[Math.floor(Math.random() * (others.length || src.length))];
    setMockQId(next.id);
    setMockRevealed(false);
    setMockRunning(false);
    setMockSecs(180);
  };

  const mockQ = filtered.find((q) => q.id === mockQId) ?? filtered[0] ?? null;

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newAnswer.trim()) return;
    onAddQuestion({
      title: newTitle.trim(),
      cat: newCat,
      diff: newDiff,
      answer: newAnswer.trim(),
      code: '',
      tip: newTip.trim(),
    });
    setNewTitle('');
    setNewAnswer('');
    setNewTip('');
    setModalOpen(false);
  };

  const mm = String(Math.floor(mockSecs / 60)).padStart(2, '0');
  const ss = String(mockSecs % 60).padStart(2, '0');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] p-1"
          role="group"
          aria-label="Interview workspace mode"
        >
          <button
            type="button"
            className="chip border-0"
            aria-pressed={view === 'qa'}
            onClick={() => setView('qa')}
          >
            Q&amp;A Bank
          </button>
          <button
            type="button"
            className="chip border-0"
            aria-pressed={view === 'dsa'}
            onClick={() => setView('dsa')}
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            DSA Problem Log
            {dsaDueCount > 0 && <span className="ml-1 text-[var(--primary)] tabular">({dsaDueCount})</span>}
          </button>
        </div>
        <span className="font-mono-label text-[var(--muted)]">
          {view === 'dsa' ? '// PATTERNS + REVISIT QUEUE' : '// SM-2 + MOCK INTERVIEW'}
        </span>
      </div>

      {view === 'dsa' ? (
        <DsaLogPanel
          problems={dsaProblems}
          onAdd={onAddDsaProblem}
          onUpdate={onUpdateDsaProblem}
          onDelete={onDeleteDsaProblem}
          onAddToTasks={onAddDsaProblemToTasks}
        />
      ) : (
        <>
      <div className="surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">SDE Interview Study Bank</h2>
            <p className="text-xs text-[var(--muted)] tabular">
              {confidentCount} confident · {reviewCount} reviewing · {questions.length} total questions
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={() => {
                setMockMode((m) => {
                  if (!m) pickNextMock();
                  return !m;
                });
              }}
            >
              {mockMode ? 'List Study Mode' : 'Mock Quiz Mode'}
            </button>
            <button type="button" className="btn-primary text-xs" onClick={() => setModalOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> Add Question
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="search"
            className="field-input flex-1"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search DSA, caching, deadlock, SOLID, STAR..."
            aria-label="Search interview questions"
          />
          <div className="flex items-center gap-2">
            <select className="field-input sm:w-32" value={diff} onChange={(e) => setDiff(e.target.value as 'All' | Difficulty)} aria-label="Filter by difficulty">
              <option value="All">All Levels</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
            <select className="field-input sm:w-36" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'All' | MasteryStatus)} aria-label="Filter by mastery">
              <option value="All">All Status</option>
              <option value="new">Not Started</option>
              <option value="reviewing">Reviewing</option>
              <option value="confident">Confident</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            className="chip"
            aria-pressed={dueOnly}
            onClick={() => setDueOnly((d) => !d)}
          >
            Due Today ({dueCount})
          </button>
          {CATS.map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {mockMode ? (
        <div className="surface-card p-5 space-y-4">
          {!mockQ ? (
            <p className="text-center text-sm text-[var(--muted)] py-6">No questions match your current filters.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="badge badge-primary">{mockQ.cat}</span>
                  <span className="badge badge-neutral">{mockQ.diff}</span>
                  {isDueToday(mockQ.srs) ? (
                    <span className="badge badge-warning">Due</span>
                  ) : mockQ.srs?.nextReviewDate ? (
                    <span className="badge badge-neutral tabular">Next {mockQ.srs.nextReviewDate}</span>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-dot text-xl font-bold tabular tracking-wider inline-flex items-center gap-1.5">
                    {mockRunning && <span className="ndot ndot-live" aria-hidden="true" />}
                    {mm}:{ss}
                  </span>
                  <button type="button" className="btn-ghost text-xs" onClick={() => setMockRunning((r) => !r)}>
                    {mockRunning ? 'Pause' : 'Start 3m'}
                  </button>
                  <button type="button" className="btn-secondary text-xs" onClick={pickNextMock}>
                    <Shuffle className="w-3.5 h-3.5" /> Next
                  </button>
                </div>
              </div>

              <div className="py-2 space-y-2">
                <h3 className="text-lg font-semibold leading-snug">{mockQ.title}</h3>
                <p className="text-xs text-[var(--muted)]">Explain your answer out loud in clear English before revealing key points.</p>
              </div>

              {!mockRevealed ? (
                <button type="button" className="btn-primary text-xs" onClick={() => setMockRevealed(true)}>
                  Reveal Key Points &amp; Answer
                </button>
              ) : (
                <div className="space-y-3 border-t border-[var(--border)] pt-4">
                  <p className="text-sm leading-relaxed">{renderInlineMarkdown(mockQ.answer)}</p>
                  {mockQ.code && <pre className="code-box">{mockQ.code}</pre>}
                  {mockQ.tip && (
                    <p className="text-xs text-[var(--muted)]">
                      <strong>English framing tip:</strong> {mockQ.tip}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--border-subtle)]">
                    <span className="text-xs text-[var(--muted)]">SM-2 recall:</span>
                    <button
                      type="button"
                      className="btn-secondary text-xs"
                      onClick={() => {
                        onReviewQuestion(mockQ.id, 'again');
                        pickNextMock();
                      }}
                    >
                      Again ({formatIntervalLabel(computeNextReview(mockQ.srs, 'again').intervalDays)})
                    </button>
                    <button
                      type="button"
                      className="btn-secondary text-xs"
                      onClick={() => {
                        onReviewQuestion(mockQ.id, 'good');
                        pickNextMock();
                      }}
                    >
                      Good ({formatIntervalLabel(computeNextReview(mockQ.srs, 'good').intervalDays)})
                    </button>
                    <button
                      type="button"
                      className="btn-primary text-xs"
                      onClick={() => {
                        onReviewQuestion(mockQ.id, 'easy');
                        pickNextMock();
                      }}
                    >
                      Easy ({formatIntervalLabel(computeNextReview(mockQ.srs, 'easy').intervalDays)})
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.length === 0 ? (
            <div className="surface-card p-6 text-center text-xs text-[var(--muted)]">
              No interview questions match your current filters.
            </div>
          ) : (
            filtered.map((q) => (
              <details key={q.id} className="study-item">
                <summary>
                  <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium leading-snug pr-2">{q.title}</span>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <span className="badge badge-primary">{q.cat}</span>
                      <span className={`badge ${q.diff === 'Hard' ? 'badge-error' : q.diff === 'Medium' ? 'badge-warning' : 'badge-neutral'}`}>{q.diff}</span>
                      <span className={`badge ${q.status === 'confident' ? 'badge-success' : q.status === 'reviewing' ? 'badge-warning' : 'badge-neutral'}`}>
                        {q.status === 'confident' ? 'Confident' : q.status === 'reviewing' ? 'Reviewing' : 'Not Started'}
                      </span>
                    </div>
                  </div>
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-[var(--border-subtle)] space-y-3 text-sm">
                  <p className="leading-relaxed">{renderInlineMarkdown(q.answer)}</p>
                  {q.code && <pre className="code-box">{q.code}</pre>}
                  {q.tip && (
                    <p className="text-xs rounded-lg bg-[color-mix(in_srgb,var(--primary)_9%,transparent)] border border-[color-mix(in_srgb,var(--primary)_25%,transparent)] p-2.5">
                      <strong>English framing tip:</strong> {q.tip}
                    </p>
                  )}
                  <div>
                    <label htmlFor={`note-${q.id}`} className="block text-xs text-[var(--muted)] mb-1">Personal notes / edge cases</label>
                    <textarea
                      id={`note-${q.id}`}
                      rows={2}
                      className="field-input text-xs"
                      value={q.notes}
                      onChange={(e) => onUpdateNotes(q.id, e.target.value)}
                      placeholder="Add your own examples or company follow-up notes..."
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-[var(--muted)] mr-1">Confidence:</span>
                      {([
                        { id: 'new', label: 'Need Practice' },
                        { id: 'reviewing', label: 'Reviewing' },
                        { id: 'confident', label: 'Confident' },
                      ] as const).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          className="chip"
                          aria-pressed={q.status === st.id}
                          onClick={() => onSetStatus(q.id, st.id)}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                    <button type="button" className="btn-ghost text-xs" onClick={() => onAddQuestionToTasks(q)}>
                      + Add to Today&apos;s Tasks
                    </button>
                  </div>
                </div>
              </details>
            ))
          )}
        </div>
      )}

      <details className="study-item">
        <summary className="text-sm font-semibold">Quick DSA Pattern Recognition Cheatsheet</summary>
        <div className="px-4 pb-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                <th scope="col" className="py-2 pr-3 font-medium">Clue in Problem</th>
                <th scope="col" className="py-2 pr-3 font-medium">Pattern</th>
                <th scope="col" className="py-2 font-medium">Typical Complexity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {DSA_PATTERNS.map((row) => (
                <tr key={row.pattern}>
                  <td className="py-2 pr-3">{row.clue}</td>
                  <td className="py-2 pr-3 font-medium">{row.pattern}</td>
                  <td className="py-2 font-mono">{row.complexity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <Modal open={modalOpen} title="Add Interview Question" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleAdd} className="space-y-3">
          <div>
            <label htmlFor="q-title" className="block text-xs text-[var(--muted)] mb-1">Question</label>
            <input id="q-title" className="field-input" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="q-cat" className="block text-xs text-[var(--muted)] mb-1">Category</label>
              <select id="q-cat" className="field-input" value={newCat} onChange={(e) => setNewCat(e.target.value as QuestionCategory)}>
                {CATS.filter((c): c is QuestionCategory => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="q-diff" className="block text-xs text-[var(--muted)] mb-1">Difficulty</label>
              <select id="q-diff" className="field-input" value={newDiff} onChange={(e) => setNewDiff(e.target.value as Difficulty)}>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="q-ans" className="block text-xs text-[var(--muted)] mb-1">Key Answer Points</label>
            <textarea id="q-ans" rows={3} className="field-input" value={newAnswer} onChange={(e) => setNewAnswer(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="q-tip" className="block text-xs text-[var(--muted)] mb-1">English Framing Tip (optional)</label>
            <input id="q-tip" className="field-input" value={newTip} onChange={(e) => setNewTip(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Save Question</button>
          </div>
        </form>
      </Modal>
        </>
      )}
    </div>
  );
}
