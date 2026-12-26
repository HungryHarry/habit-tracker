import { HABIT_COUNT } from '../habits/catalog.js';
import { addDays, daysBetween } from './berlin-day.js';

export const TASK_COUNT = HABIT_COUNT;

export type DayStatus = 'done' | 'partial' | 'missed';

export type HistorySummary = {
  /** Days that count: every finished day since registration, plus today once it is done. */
  total: number;
  done: number;
  partial: number;
  missed: number;
  /** Habit score from 0 to 100: average share of completed tasks over the counted days, rounded down. */
  score: number;
};

/** DAY 1 is the day of registration (Europe/Berlin). */
export function dayNumber(firstDay: string, date: string): number {
  return daysBetween(firstDay, date) + 1;
}

export function dayStatus(completedCount: number): DayStatus {
  if (completedCount >= TASK_COUNT) return 'done';
  return completedCount > 0 ? 'partial' : 'missed';
}

/**
 * Every task is worth the same, so a day with all tasks done is worth 100 points.
 * Rounded down, so the score never reaches a level before it is really earned.
 */
export function habitScore(completedTasks: number, days: number): number {
  return days > 0 ? Math.floor((completedTasks * 100) / (TASK_COUNT * days)) : 0;
}

/**
 * Counts done / partial / missed days and the score over them. Today only counts once all tasks are
 * done, so it does not show up as "missed" while it can still be finished.
 */
export function summarize(firstDay: string, today: string, counts: ReadonlyMap<string, number>): HistorySummary {
  const summary: HistorySummary = { total: 0, done: 0, partial: 0, missed: 0, score: 0 };
  let completedTasks = 0;
  for (let day = firstDay; daysBetween(day, today) > 0; day = addDays(day, 1)) {
    const completedCount = counts.get(day) ?? 0;
    summary[dayStatus(completedCount)]++;
    summary.total++;
    completedTasks += completedCount;
  }
  if (daysBetween(firstDay, today) >= 0 && dayStatus(counts.get(today) ?? 0) === 'done') {
    summary.done++;
    summary.total++;
    completedTasks += TASK_COUNT;
  }
  summary.score = habitScore(completedTasks, summary.total);
  return summary;
}
