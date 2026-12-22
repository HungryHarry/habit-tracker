import { apiRequest, photoForm } from '../lib/api'

export type Sport = { type: string; minutes: number }

export type EntryValues = {
  pagesRead: number | null
  hasPhoto: boolean
  weightKg: number | null
  sport: Sport | null
  mobilityMinutes: number | null
  /** Short-lived signed link to today's photo (only ever sent to its owner) */
  photoUrl: string | null
}

export type DayView = {
  date: string
  /** DAY 1 = day of registration or of the last tracker reset */
  dayNumber: number
  isToday: boolean
  completedCount: number
  done: boolean
  /**
   * Last weight tracked before today. Missing in data stored by an older
   * version of the app and while an older backend is still running.
   */
  previousWeightKg?: number | null
  entry: EntryValues
}

export type EntryUpdate = Partial<{
  pagesRead: number | null
  weightKg: number | null
  sport: Sport | null
  mobilityMinutes: number | null
}>

export const TASK_COUNT = 5

/** Prefix of every entries query, e.g. to drop them all after a tracker reset */
export const ENTRIES_QUERY_KEY = ['entries']
export const TODAY_QUERY_KEY = ['entries', 'today']
export const HISTORY_QUERY_KEY = ['entries', 'history']
export const dayQueryKey = (date: string) => ['entries', 'day', date]

export type HistorySummary = { total: number; done: number; partial: number; missed: number }

export type WeightEntry = { dayNumber: number; weightKg: number }

export type History = {
  /** DAY 1 and today, both YYYY-MM-DD */
  firstDay: string
  today: string
  /** Days with at least one task done */
  days: { date: string; completedCount: number }[]
  /**
   * Days with a weight entry since DAY 1, oldest first. Missing in data stored
   * by an older version of the app and while an older backend is still running.
   */
  weights?: WeightEntry[]
  summary: HistorySummary
}

export const SPORT_TYPES = ['Laufen', 'Radfahren', 'Krafttraining', 'Schwimmen'] as const

export const entriesApi = {
  today: () => apiRequest<DayView>('/api/entries/today'),
  day: (date: string) => apiRequest<DayView>(`/api/entries/${date}`),
  history: () => apiRequest<History>('/api/entries/history'),
  update: (date: string, update: EntryUpdate) =>
    apiRequest<DayView>(`/api/entries/${date}`, { method: 'PATCH', body: JSON.stringify(update) }),
  uploadPhoto: (date: string, file: Blob) =>
    apiRequest<DayView>(`/api/entries/${date}/photo`, { method: 'PUT', body: photoForm(file) }),
  removePhoto: (date: string) => apiRequest<DayView>(`/api/entries/${date}/photo`, { method: 'DELETE' }),
  /** Deletes all entries and daily photos; today becomes DAY 1 */
  reset: () => apiRequest<void>('/api/entries/reset', { method: 'POST' }),
}
