import type { DailyEntry, HabitSelection, HabitValue } from '../generated/prisma/client.js';
import { dayToDate } from '../entries/berlin-day.js';

/** Number of habits a user tracks per day. */
export const HABIT_COUNT = 5;
/** Own habits a user can have at the same time. */
export const MAX_OWN_HABITS = 5;
/** Largest value for an own habit, except minutes. */
const MAX_VALUE = 1_000_000;
const MINUTES_PER_DAY = 1440;

/** Habits every user can pick; their values are columns of `daily_entries` (ADR-15). */
export const BUILT_IN_HABITS = [
  { key: 'reading', name: 'Lesen', unit: 'Seiten' },
  { key: 'photo', name: 'Tagesfoto', unit: 'Foto' },
  { key: 'weight', name: 'Gewicht', unit: 'kg' },
  { key: 'sport', name: 'Sport', unit: 'Minuten' },
  { key: 'mobility', name: 'Stretching / Mobility', unit: 'Minuten' },
] as const;

export type BuiltInKey = (typeof BUILT_IN_HABITS)[number]['key'];

/** Applies until a user changes the selection for the first time. */
export const DEFAULT_SELECTION: string[] = BUILT_IN_HABITS.map((habit) => habit.key);

export function builtInHabit(key: string) {
  return BUILT_IN_HABITS.find((habit) => habit.key === key);
}

/** The 5 habits that apply on `day` (`YYYY-MM-DD`): the latest selection made on or before it. */
export function selectionOn(selections: Pick<HabitSelection, 'fromDate' | 'habits'>[], day: string): string[] {
  const time = dayToDate(day).getTime();
  const latest = selections
    .filter((selection) => selection.fromDate.getTime() <= time)
    .sort((a, b) => b.fromDate.getTime() - a.fromDate.getTime())[0];
  return latest?.habits ?? DEFAULT_SELECTION;
}

export type EntryRow = DailyEntry & { habitValues: HabitValue[] };

/** Done: there is a value, or there was one until the habit was deselected later. */
export function isDone(entry: EntryRow | null, key: string): boolean {
  if (!entry) return false;
  if (entry.clearedHabits.includes(key)) return true;
  switch (key) {
    case 'reading':
      return entry.pagesRead !== null;
    case 'photo':
      return entry.photoKey !== null;
    case 'weight':
      return entry.weightKg !== null;
    case 'sport':
      return entry.sportType !== null && entry.sportMinutes !== null;
    case 'mobility':
      return entry.mobilityMinutes !== null;
    default:
      return entry.habitValues.some((value) => value.habitId === key);
  }
}

/** Counts only the habits that applied on that day. */
export function countCompleted(entry: EntryRow | null, habits: string[]): number {
  return habits.filter((key) => isDone(entry, key)).length;
}

export type ValueRule = { wholeNumber: boolean; max: number };

/** Which values an own habit accepts, depending on its unit. They are always above 0. */
export function valueRule(unit: string): ValueRule {
  return {
    wholeNumber: ['Minuten', 'Stück', 'Schritte'].includes(unit),
    max: unit === 'Minuten' ? MINUTES_PER_DAY : MAX_VALUE,
  };
}

export function isValidValue(unit: string, value: number): boolean {
  const rule = valueRule(unit);
  const scaled = rule.wholeNumber ? value : value * 100;
  return value > 0 && value <= rule.max && Math.abs(scaled - Math.round(scaled)) < 1e-6;
}

/** One of the 5 habits that applied on a day. */
export type DayHabit = {
  /** Key of a built-in habit or id of an own one */
  key: string;
  name: string;
  unit: string;
  own: boolean;
  /** Stays true when the value was deleted because the habit was deselected later */
  done: boolean;
  /** Only for own habits; built-in ones have their values in `entry` */
  value: number | null;
  /** Which values an own habit accepts */
  rule: ValueRule | null;
};
