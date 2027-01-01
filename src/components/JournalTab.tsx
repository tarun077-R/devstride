import { useState, type FormEvent } from 'react';
import type { JournalEntry } from '../types';
import { getLocalDateKey } from '../utils/dates';
import { analyzeEnglishText, type AnalysisResult } from '../utils/englishAnalyzer';

interface JournalTabProps {
  entries: JournalEntry[];
  onSaveEntry: (entry: Omit<JournalEntry, 'id'>) => void;
  onDeleteEntry: (id: string) => void;
  onSendPrioritiesToTasks: (lines: string[]) => void;
}

export function JournalTab({
  entries,
  onSaveEntry,
  onDeleteEntry,
  onSendPrioritiesToTasks,
}: JournalTabProps) {
  const [date, setDate] = useState(getLocalDateKey());
  const [win, setWin] = useState('');
  const [learned, setLearned] = useState('');
  const [improve, setImprove] = useState('');
  const [tomorrow, setTomorrow] = useState('');
  const [feedback, setFeedback] = useState<AnalysisResult | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!win.trim() && !learned.trim() && !improve.trim() && !tomorrow.trim()) return;
    onSaveEntry({
      date: date || getLocalDateKey(),
      win: win.trim(),
      learned: learned.trim(),
      improve: improve.trim(),
      tomorrow: tomorrow.trim(),
    });
  };

  const handleCheckEnglish = () => {
    const combined = [win, learned, improve].filter(Boolean).join(' ').trim();
    if (!combined) return;
    setFeedback(analyzeEnglishText(combined));
  };

  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-6 space-y-4">
        <div className="surface-card p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Daily Reflection &amp; English Log</h2>
            <input
              type="date"
              className="field-input text-xs w-auto py-1"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Journal entry date"
            />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="j-win" className="block text-xs font-medium text-[var(--muted)] mb-1">
                Today&apos;s win (write 1–3 clear English sentences)
              </label>
              <textarea id="j-win" rows={2} className="field-input resize-y" value={win} onChange={(e) => setWin(e.target.value)} placeholder="Today I solved two sliding window problems and explained the O(n) approach aloud." />
            </div>
            <div>
              <label htmlFor="j-learned" className="block text-xs font-medium text-[var(--muted)] mb-1">
                1 technical concept I mastered
              </label>
              <textarea id="j-learned" rows={2} className="field-input resize-y" value={learned} onChange={(e) => setLearned(e.target.value)} placeholder="Learned how B-Tree indexes speed up range queries..." />
            </div>
            <div>
              <label htmlFor="j-improve" className="block text-xs font-medium text-[var(--muted)] mb-1">
                1 mistake or English slip to fix
              </label>
              <textarea id="j-improve" rows={2} className="field-input resize-y" value={improve} onChange={(e) => setImprove(e.target.value)} placeholder="Avoid saying 'discuss about' — use 'discuss'." />
            </div>
            <div>
              <label htmlFor="j-next" className="block text-xs font-medium text-[var(--muted)] mb-1">
                Tomorrow&apos;s top priorities (one per line)
              </label>
              <textarea id="j-next" rows={2} className="field-input resize-y" value={tomorrow} onChange={(e) => setTomorrow(e.target.value)} placeholder={'Revise Graph BFS/DFS\nPractice 5 vocab flashcards aloud'} />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button type="submit" className="btn-primary text-xs">Save Entry</button>
              <button type="button" className="btn-secondary text-xs" onClick={handleCheckEnglish}>Check My English</button>
              <button
                type="button"
                className="btn-ghost text-xs ml-auto"
                onClick={() => {
                  const lines = tomorrow.split('\n').map((l) => l.trim()).filter(Boolean);
                  if (lines.length) onSendPrioritiesToTasks(lines);
                }}
              >
                Send Priorities → Tasks
              </button>
            </div>
          </form>

          {feedback && (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-xs space-y-1.5">
              {feedback.findings.length === 0 ? (
                <p className="text-[var(--success)] font-medium">Looks crisp and clear! ({feedback.words} words, {feedback.sentences} sentences)</p>
              ) : (
                <>
                  <p className="font-medium">{feedback.findings.length} English polish tip{feedback.findings.length > 1 ? 's' : ''}:</p>
                  <ul className="list-disc pl-4 space-y-1 text-[var(--muted)]">
                    {feedback.findings.map((f) => (
                      <li key={f.match}><strong className="text-[var(--fg)]">&ldquo;{f.match}&rdquo;</strong> — {f.fix}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Saved Entries</h2>
          <span className="text-xs text-[var(--muted)] tabular">{entries.length} entr{entries.length === 1 ? 'y' : 'ies'}</span>
        </div>

        {sorted.length === 0 ? (
          <div className="surface-card p-6 text-center text-xs text-[var(--muted)]">
            Your daily reflections will appear here. Write one short win in English today!
          </div>
        ) : (
          <div className="space-y-2.5">
            {sorted.map((entry) => (
              <details key={entry.id} className="study-item">
                <summary>
                  <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold tabular">{entry.date}</span>
                    <span className="text-xs text-[var(--muted)] truncate max-w-[14rem]">{entry.win || entry.learned || 'Daily log'}</span>
                  </div>
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-[var(--border-subtle)] space-y-2.5 text-xs">
                  {entry.win && <div><strong>Win:</strong><p className="text-[var(--muted)] mt-0.5 whitespace-pre-wrap">{entry.win}</p></div>}
                  {entry.learned && <div><strong>Learned:</strong><p className="text-[var(--muted)] mt-0.5 whitespace-pre-wrap">{entry.learned}</p></div>}
                  {entry.improve && <div><strong>To Improve:</strong><p className="text-[var(--muted)] mt-0.5 whitespace-pre-wrap">{entry.improve}</p></div>}
                  {entry.tomorrow && <div><strong>Next Priorities:</strong><p className="text-[var(--muted)] mt-0.5 whitespace-pre-wrap">{entry.tomorrow}</p></div>}
                  <div className="flex justify-end pt-1">
                    <button type="button" className="btn-ghost text-xs text-[var(--error)]" onClick={() => onDeleteEntry(entry.id)}>Delete</button>
                  </div>
                </div>
              </details>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
