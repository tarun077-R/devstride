import type { SrsMeta } from '../types';
import { getLocalDateKey } from './dates.ts';

export type ReviewGrade = 'again' | 'good' | 'easy';

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return getLocalDateKey(dt);
}

export function isDueToday(srs: SrsMeta | undefined, todayKey = getLocalDateKey()): boolean {
  if (!srs || !srs.nextReviewDate) return true;
  return srs.nextReviewDate <= todayKey;
}

/**
 * Lightweight SM-2 spaced repetition scheduler.
 */
export function computeNextReview(
  prev: SrsMeta | undefined,
  grade: ReviewGrade,
  todayKey = getLocalDateKey()
): SrsMeta {
  const ease = prev?.ease ?? 2.5;
  const interval = prev?.intervalDays ?? 0;
  const reps = prev?.reps ?? 0;

  let nextEase = ease;
  let nextInterval = 1;
  let nextReps = reps;

  if (grade === 'again') {
    nextReps = 0;
    nextInterval = 1;
    nextEase = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
  } else if (grade === 'good') {
    nextReps = reps + 1;
    if (nextReps === 1) nextInterval = 1;
    else if (nextReps === 2) nextInterval = 3;
    else nextInterval = Math.max(4, Math.round(interval * ease));
    nextEase = Number(ease.toFixed(2));
  } else {
    // easy
    nextReps = reps + 1;
    if (nextReps === 1) nextInterval = 4;
    else if (nextReps === 2) nextInterval = 7;
    else nextInterval = Math.max(8, Math.round(interval * ease * 1.3));
    nextEase = Math.min(3.2, Number((ease + 0.15).toFixed(2)));
  }

  return {
    ease: nextEase,
    intervalDays: nextInterval,
    reps: nextReps,
    nextReviewDate: addDaysToDateKey(todayKey, nextInterval),
  };
}

export function formatIntervalLabel(days: number): string {
  if (days <= 1) return '1d';
  if (days < 30) return `${days}d`;
  const mo = Math.round(days / 30);
  return `${mo}mo`;
}
