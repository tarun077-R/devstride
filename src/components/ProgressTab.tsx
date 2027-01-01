import type { DailyStat, InterviewQuestion, QuestionCategory, RoadmapItem, VocabCard } from '../types';
import { getLast7Days } from '../utils/dates';

interface ProgressTabProps {
  dailyStats: Record<string, DailyStat>;
  vocab: VocabCard[];
  questions: InterviewQuestion[];
  roadmap: RoadmapItem[];
  onToggleRoadmap: (id: string) => void;
  onPushRoadmapToTask: (item: RoadmapItem) => void;
}

export function ProgressTab({
  dailyStats,
  vocab,
  questions,
  roadmap,
  onToggleRoadmap,
  onPushRoadmapToTask,
}: ProgressTabProps) {
  const days = getLast7Days(dailyStats);
  const maxVal = Math.max(4, ...days.flatMap((d) => [d.tasks, d.english, d.interview]));
  const totalT = days.reduce((a, b) => a + b.tasks, 0);
  const totalE = days.reduce((a, b) => a + b.english, 0);
  const totalI = days.reduce((a, b) => a + b.interview, 0);
  const totalF = days.reduce((a, b) => a + b.focus, 0);

  const svgW = 560, svgH = 200, padL = 30, padR = 12, padT = 14, padB = 30;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;
  const groupW = innerW / 7;
  const barW = Math.min(14, (groupW - 14) / 3);
  const yTicks = [0, Math.ceil(maxVal / 2), maxVal];

  const cats: QuestionCategory[] = ['DSA', 'System Design', 'Core CS', 'OOP & Web', 'Behavioral'];
  const barClasses = ['', 'bar-chart2', 'bar-chart3', 'bar-warning', 'bar-chart4'];
  const masteryRows = [
    {
      label: 'English Vocabulary',
      done: vocab.filter((v) => v.mastered).length,
      total: vocab.length,
      cls: 'bar-success',
    },
    ...cats.map((c, idx) => {
      const grp = questions.filter((q) => q.cat === c);
      return {
        label: c,
        done: grp.filter((q) => q.status === 'confident').length,
        total: grp.length,
        cls: barClasses[idx % barClasses.length],
      };
    }),
  ];

  const weeks = [...new Set(roadmap.map((r) => r.week))];
  const doneRM = roadmap.filter((r) => r.done).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 surface-card p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Last 7 Days Activity</h2>
              <p className="text-xs text-[var(--muted)]">Daily tasks completed, English drills, and interview reviews.</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-[var(--muted)]">
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: 'var(--chart-1)' }} />Tasks</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: 'var(--chart-2)' }} />English</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: 'var(--chart-3)' }} />Interview</span>
            </div>
          </div>

          <figure className="space-y-2">
            <div className="w-full overflow-x-auto">
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto min-w-[300px]" role="img" aria-label="7-day activity chart">
                {yTicks.map((t) => {
                  const y = padT + innerH - (t / maxVal) * innerH;
                  return (
                    <g key={t}>
                      <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="var(--border)" strokeDasharray="3 3" opacity="0.7" />
                      <text x={padL - 6} y={y + 4} textAnchor="end" fill="var(--muted)" fontSize="11">{t}</text>
                    </g>
                  );
                })}
                {days.map((d, i) => {
                  const gx = padL + i * groupW + (groupW - barW * 3 - 4) / 2;
                  const specs = [
                    { val: d.tasks, color: 'var(--chart-1)', name: 'Tasks' },
                    { val: d.english, color: 'var(--chart-2)', name: 'English' },
                    { val: d.interview, color: 'var(--chart-3)', name: 'Interview' },
                  ];
                  return (
                    <g key={d.key}>
                      {specs.map((s, idx) => {
                        const h = s.val > 0 ? Math.max(4, (s.val / maxVal) * innerH) : 2;
                        const y = padT + innerH - h;
                        return (
                          <rect
                            key={s.name}
                            x={gx + idx * (barW + 2)}
                            y={y}
                            width={barW}
                            height={h}
                            rx="2.5"
                            fill={s.color}
                            opacity={s.val > 0 ? 1 : 0.25}
                          >
                            <title>{`${d.label} ${s.name}: ${s.val}`}</title>
                          </rect>
                        );
                      })}
                      <text x={padL + i * groupW + groupW / 2} y={svgH - 8} textAnchor="middle" fill="var(--muted)" fontSize="11">
                        {d.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            <figcaption className="text-xs text-[var(--muted)]">
              7-day totals: {totalT} tasks completed, {totalE} English drills, {totalI} interview reviews, and {totalF} focus minutes.
            </figcaption>
          </figure>

          <details className="study-item">
            <summary className="text-xs font-medium py-2">View weekly numbers as table</summary>
            <div className="px-4 pb-3 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs tabular">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                    <th scope="col" className="py-1.5 pr-3">Day</th>
                    <th scope="col" className="py-1.5 pr-3">Tasks</th>
                    <th scope="col" className="py-1.5 pr-3">English</th>
                    <th scope="col" className="py-1.5 pr-3">Interview</th>
                    <th scope="col" className="py-1.5">Focus (m)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {days.map((d) => (
                    <tr key={d.key}>
                      <td className="py-1.5 pr-3 font-medium">{d.label}</td>
                      <td className="py-1.5 pr-3">{d.tasks}</td>
                      <td className="py-1.5 pr-3">{d.english}</td>
                      <td className="py-1.5 pr-3">{d.interview}</td>
                      <td className="py-1.5">{d.focus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>

        <div className="lg:col-span-5 surface-card p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold">Readiness Breakdown</h2>
            <p className="text-xs text-[var(--muted)]">Mastery across interview pillars &amp; English vocabulary.</p>
          </div>
          <div className="space-y-3">
            {masteryRows.map((r) => {
              const pct = r.total ? Math.round((r.done / r.total) * 100) : 0;
              return (
                <div key={r.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{r.label}</span>
                    <span className="text-[var(--muted)] tabular">{r.done}/{r.total} ({pct}%)</span>
                  </div>
                  <progress className={r.cls} value={r.done} max={Math.max(1, r.total)} aria-label={`${r.label} mastery`} />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="surface-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">4-Week SDE Interview + English Roadmap</h2>
            <p className="text-xs text-[var(--muted)]">Check off milestones as you progress or push any item straight into Today&apos;s Tasks.</p>
          </div>
          <span className="badge badge-neutral tabular">{doneRM} / {roadmap.length} milestones</span>
        </div>

        <div className="space-y-2.5">
          {weeks.map((week, wi) => {
            const items = roadmap.filter((r) => r.week === week);
            const wDone = items.filter((i) => i.done).length;
            return (
              <details key={week} className="study-item" open={wi === 0}>
                <summary className="text-sm font-semibold">
                  <span className="flex-1 flex items-center justify-between gap-2">
                    <span>{week}</span>
                    <span className={`badge ${wDone === items.length ? 'badge-success' : 'badge-neutral'} tabular`}>{wDone}/{items.length}</span>
                  </span>
                </summary>
                <div className="px-4 pb-3 pt-1 border-t border-[var(--border-subtle)] space-y-2">
                  {items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2 py-1">
                      <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          className="task-check mt-0.5"
                          checked={item.done}
                          onChange={() => onToggleRoadmap(item.id)}
                        />
                        <span className={`text-xs leading-snug ${item.done ? 'line-through text-[var(--muted)]' : ''}`}>{item.title}</span>
                      </label>
                      <button type="button" className="btn-ghost text-xs shrink-0" onClick={() => onPushRoadmapToTask(item)}>
                        + Task
                      </button>
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      </div>
    </div>
  );
}
