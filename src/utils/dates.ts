import type { DailyStat } from '../types';

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(date = new Date()): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatDateKeyShort(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric' }).format(dt);
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function calculateStreak(dailyStats: Record<string, DailyStat>): number {
  let streak = 0;
  const d = new Date();
  for (let i = 0; i < 365; i++) {
    const key = getLocalDateKey(d);
    const s = dailyStats[key];
    const active =
      s &&
      (s.tasksCompleted > 0 ||
        s.englishDrills > 0 ||
        s.interviewReviews > 0 ||
        s.focusMins > 0);
    if (active) {
      streak++;
    } else if (i !== 0) {
      break;
    }
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export interface DaySummary {
  key: string;
  label: string;
  tasks: number;
  english: number;
  interview: number;
  focus: number;
}

export function getLast7Days(dailyStats: Record<string, DailyStat>): DaySummary[] {
  const days: DaySummary[] = [];
  const d = new Date();
  d.setDate(d.getDate() - 6);
  for (let i = 0; i < 7; i++) {
    const key = getLocalDateKey(d);
    const s = dailyStats[key];
    days.push({
      key,
      label: formatDateKeyShort(key),
      tasks: s?.tasksCompleted ?? 0,
      english: s?.englishDrills ?? 0,
      interview: s?.interviewReviews ?? 0,
      focus: s?.focusMins ?? 0,
    });
    d.setDate(d.getDate() + 1);
  }
  return days;
}
