import type { HistorySummary } from '../today/entries-api'

/** Share of days (in percent) from which a routine turns into a habit */
export const TIPPING_POINT = 80

/**
 * - `perfect`: perfect days alone are above the tipping point (wireframe 12b)
 * - `good`: only perfect and good days together are above it (12c)
 * - `below`: neither is (12d), also while no day counts yet
 */
export type HabitLevel = 'perfect' | 'good' | 'below'

/** Compares in whole numbers, so exactly 80 % is never above the tipping point by rounding. */
const isAbove = (days: number, total: number) => days * 100 > total * TIPPING_POINT

export function habitLevel({ total, done, partial }: HistorySummary): HabitLevel {
  if (isAbove(done, total)) return 'perfect'
  return isAbove(done + partial, total) ? 'good' : 'below'
}

/** Percentage of all days, not rounded; 0 while no day counts yet. */
export function percentOf(days: number, total: number): number {
  return total > 0 ? (days / total) * 100 : 0
}
