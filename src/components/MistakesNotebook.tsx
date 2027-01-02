import { Check, Trash2, Mic } from 'lucide-react';
import type { MistakeItem } from '../types';

interface MistakesNotebookProps {
  mistakes: MistakeItem[];
  onAdvance: (id: string) => void;
  onDelete: (id: string) => void;
  onPracticePronunciation: () => void;
}

export function MistakesNotebook({
  mistakes,
  onAdvance,
  onDelete,
  onPracticePronunciation,
}: MistakesNotebookProps) {
  const active = mistakes.filter((m) => !m.cleared);
  const clearedCount = mistakes.filter((m) => m.cleared).length;

  return (
    <div className="surface-card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono-label text-[var(--muted)]">// Auto-Collected</p>
          <h2 className="text-base font-semibold mt-0.5">Mistakes Notebook</h2>
        </div>
        <span className="badge badge-neutral tabular">
          {active.length} active · {clearedCount} cleared
        </span>
      </div>

      <p className="text-xs text-[var(--muted)]">
        Pronunciation misses and phrasing slips collect here automatically. Nail any item <strong>3 times</strong> to clear it.
      </p>

      {mistakes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--muted)]">
          No slips tracked yet. Run a Fluency Check or Pronunciation Check to build your review list.
        </div>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {mistakes.slice(0, 12).map((m) => (
            <div
              key={m.id}
              className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg)] p-3 text-xs space-y-1.5 ${
                m.cleared ? 'opacity-60' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`font-semibold text-sm ${m.cleared ? 'line-through' : ''}`}>
                      {m.term}
                    </span>
                    <span className={`badge ${m.kind === 'pronunciation' ? 'badge-warning' : 'badge-primary'}`}>
                      {m.kind}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--muted)] tabular">
                      {m.hits}×
                    </span>
                  </div>
                  <p className="text-[var(--muted)]">{m.tip}</p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {!m.cleared && (
                    <button
                      type="button"
                      className="btn-ghost p-1.5"
                      onClick={() => onAdvance(m.id)}
                      title="Mark practiced correctly (+1)"
                      aria-label={`Mark ${m.term} practiced correctly`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-ghost p-1.5 text-[var(--error)]"
                    onClick={() => onDelete(m.id)}
                    aria-label={`Remove ${m.term} from notebook`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-1" aria-label={`Mastery progress ${m.clearStreak} of 3`}>
                  {[0, 1, 2].map((step) => (
                    <span
                      key={step}
                      className="inline-block w-2 h-2 rounded-full"
                      style={{
                        background: step < m.clearStreak ? 'var(--primary)' : 'var(--border)',
                      }}
                    />
                  ))}
                  <span className="font-mono text-[10px] text-[var(--muted)] ml-1 tabular">
                    {m.cleared ? 'CLEARED' : `${m.clearStreak}/3`}
                  </span>
                </div>
                {m.kind === 'pronunciation' && !m.cleared && (
                  <button
                    type="button"
                    className="btn-ghost text-[10px] py-0.5 px-2"
                    onClick={onPracticePronunciation}
                  >
                    <Mic className="w-3 h-3" /> Retry
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
