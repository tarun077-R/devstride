import { useEffect, useState } from 'react';
import { MessageSquare, RotateCcw, Check } from 'lucide-react';
import { ROLEPLAY_SCENARIOS } from '../data/roleplays';
import { analyzeEnglishText, type AnalysisResult } from '../utils/englishAnalyzer';

interface RoleplayPanelProps {
  onLogDrill: () => void;
  onRecordMistake: (term: string, kind: 'pronunciation' | 'phrasing', tip: string) => void;
}

export function RoleplayPanel({ onLogDrill, onRecordMistake }: RoleplayPanelProps) {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [filter, setFilter] = useState<'All' | 'Work' | 'Interview' | 'Everyday'>('All');
  const [secs, setSecs] = useState(ROLEPLAY_SCENARIOS[0].durationSecs);
  const [running, setRunning] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const [draft, setDraft] = useState('');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [completedIds, setCompletedIds] = useState<string[]>([]);

  const pool =
    filter === 'All'
      ? ROLEPLAY_SCENARIOS
      : ROLEPLAY_SCENARIOS.filter((s) => s.context === filter);

  const safeIdx = pool.length ? scenarioIdx % pool.length : 0;
  const scenario = pool[safeIdx] ?? ROLEPLAY_SCENARIOS[0];

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecs((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const selectScenario = (idx: number, nextPool = pool) => {
    const target = nextPool[idx] ?? ROLEPLAY_SCENARIOS[0];
    setScenarioIdx(idx);
    setRunning(false);
    setSecs(target.durationSecs);
    setShowSample(false);
    setDraft('');
    setAnalysis(null);
  };

  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  const isDone = completedIds.includes(scenario.id);

  return (
    <div className="space-y-4">
      {/* Context Filter + Scenario Selector */}
      <div className="surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
              Everyday Work &amp; Life Roleplay
            </h2>
            <p className="text-xs text-[var(--muted)]">
              Practice real conversations out loud in 60 seconds, then compare with a crisp sample response.
            </p>
          </div>
          <span className="font-mono-label text-[var(--muted)] tabular">
            {completedIds.length}/{ROLEPLAY_SCENARIOS.length} practiced
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', 'Work', 'Interview', 'Everyday'] as const).map((ctx) => (
            <button
              key={ctx}
              type="button"
              className="chip"
              aria-pressed={filter === ctx}
              onClick={() => {
                setFilter(ctx);
                const nextPool =
                  ctx === 'All'
                    ? ROLEPLAY_SCENARIOS
                    : ROLEPLAY_SCENARIOS.filter((s) => s.context === ctx);
                selectScenario(0, nextPool);
              }}
            >
              {ctx}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {pool.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              className="chip shrink-0"
              aria-pressed={idx === safeIdx}
              onClick={() => selectScenario(idx)}
            >
              {completedIds.includes(s.id) && <Check className="w-3 h-3 text-[var(--success)]" aria-hidden="true" />}
              {s.title}
            </button>
          ))}
        </div>
      </div>

      {/* Active Roleplay Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 surface-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="badge badge-primary">{scenario.context}</span>
                {isDone && <span className="badge badge-success">Practiced</span>}
              </div>
              <h3 className="text-lg font-semibold leading-snug">{scenario.title}</h3>
              <p className="text-xs text-[var(--muted)]">{scenario.goal}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="font-dot text-2xl font-bold tabular tracking-wider inline-flex items-center gap-1.5">
                {running && <span className="ndot ndot-live" aria-hidden="true" />}
                {mm}:{ss}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-primary text-xs"
              onClick={() => {
                if (secs === 0) setSecs(scenario.durationSecs);
                setRunning((r) => !r);
              }}
            >
              {running ? 'Pause' : `Start ${scenario.durationSecs}s Timer`}
            </button>
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={() => {
                setRunning(false);
                setSecs(scenario.durationSecs);
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset
            </button>
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={() => setShowSample((s) => !s)}
            >
              {showSample ? 'Hide Sample' : 'Reveal Sample'}
            </button>
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={() => {
                if (!completedIds.includes(scenario.id)) {
                  setCompletedIds((prev) => [...prev, scenario.id]);
                }
                onLogDrill();
              }}
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" /> Log Drill Done
            </button>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="roleplay-draft" className="block text-xs font-medium text-[var(--muted)]">
              Optional: draft your response &amp; check fillers
            </label>
            <textarea
              id="roleplay-draft"
              rows={4}
              className="field-input resize-y text-sm"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write what you would say in this situation..."
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[var(--muted)] tabular">
                {draft.trim() ? draft.trim().split(/\s+/).length : 0} words
              </span>
              <button
                type="button"
                className="btn-ghost text-xs"
                disabled={!draft.trim()}
                onClick={() => {
                  const res = analyzeEnglishText(draft);
                  setAnalysis(res);
                  res.findings.forEach((f) => onRecordMistake(f.match, 'phrasing', f.fix));
                }}
              >
                Check Phrasing
              </button>
            </div>
          </div>

          {analysis && (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-xs space-y-1.5">
              {analysis.findings.length === 0 ? (
                <p className="text-[var(--success)] font-medium">
                  Clean phrasing! {analysis.words} words, avg {analysis.avgWords} words/sentence.
                </p>
              ) : (
                <>
                  <p className="font-medium">
                    {analysis.findings.length} phrasing slip{analysis.findings.length > 1 ? 's' : ''} added to Mistakes Notebook:
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[var(--muted)]">
                    {analysis.findings.map((f) => (
                      <li key={f.match}>
                        <strong className="text-[var(--fg)]">&ldquo;{f.match}&rdquo;</strong> — {f.fix}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}

          {showSample && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 space-y-2 text-sm">
              <p className="font-mono-label text-[var(--muted)]">// Sample Natural Response</p>
              <p className="leading-relaxed">&ldquo;{scenario.sample}&rdquo;</p>
              <p className="text-xs text-[var(--muted)] pt-1 border-t border-[var(--border-subtle)]">
                <strong>Tip:</strong> {scenario.tip}
              </p>
            </div>
          )}
        </div>

        {/* Coaching Sidebar */}
        <div className="lg:col-span-5 space-y-4">
          <div className="surface-card p-4 space-y-2.5">
            <p className="font-mono-label text-[var(--muted)]">// Key Sentence Starters</p>
            <ul className="space-y-2 text-xs">
              {scenario.starters.map((line) => (
                <li
                  key={line}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg)] px-3 py-2 font-medium leading-relaxed"
                >
                  &ldquo;{line}&rdquo;
                </li>
              ))}
            </ul>
          </div>

          <div className="surface-card p-4 space-y-2.5">
            <p className="font-mono-label text-[var(--muted)]">// Upgrade Your Phrasing</p>
            <div className="space-y-2 text-xs">
              {scenario.upgrades.map((u) => (
                <div
                  key={u.instead}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg)] p-3 space-y-1"
                >
                  <p className="text-[var(--muted)] line-through">&ldquo;{u.instead}&rdquo;</p>
                  <p className="font-medium text-[var(--success)]">&rarr; &ldquo;{u.say}&rdquo;</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
