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

/** The part of a day that friends may see (F21) */
export type SharedValues = Omit<EntryValues, 'photoUrl'>

/** Which values an own habit accepts (always above 0) */
export type ValueRule = { wholeNumber: boolean; max: number }

/** One of the 5 habits that applied on a day */
export type DayHabit = {
  /** Key of a built-in habit or id of an own one */
  key: string
  name: string
  unit: string
  own: boolean
  /** Also true without a value, when the values were deleted because the habit was deselected later */
  done: boolean
  /** Only for own habits; built-in ones have their values in `entry` */
  value: number | null
  rule: ValueRule | null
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
  /** Missing in the same cases; then the 5 built-in habits apply */
  habits?: DayHabit[]
  entry: EntryValues
}

export type EntryUpdate = Partial<{
  pagesRead: number | null
  weightKg: number | null
  sport: Sport | null
  mobilityMinutes: number | null
  /** Own habits by id */
  habitValues: Record<string, number | null>
}>

export const TASK_COUNT = 5

/** Prefix of every entries query, e.g. to drop them all after a tracker reset */
export const ENTRIES_QUERY_KEY = ['entries']
export const TODAY_QUERY_KEY = ['entries', 'today']
export const HISTORY_QUERY_KEY = ['entries', 'history']
export const PHOTOS_QUERY_KEY = ['entries', 'photos']
export const dayQueryKey = (date: string) => ['entries', 'day', date]

export type HistorySummary = {
  /** Number of days that count */
  total: number
  done: number
  partial: number
  missed: number
  /** Habit score from 0 to 100. Missing in the same cases as `weights` below. */
  score?: number
}

export type WeightEntry = { dayNumber: number; weightKg: number }

/** Values of one habit since DAY 1, oldest first */
export type Category = {
  key: string
  name: string
  unit: string
  own: boolean
  values: { dayNumber: number; value: number }[]
}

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
  /** Number of daily photos since DAY 1. Missing in the same cases. */
  photoCount?: number
  /** Current habits with at least one value, without weight and photo. Missing in the same cases. */
  categories?: Category[]
  summary: HistorySummary
}

/** A daily photo for the slideshow; `url` is a short-lived signed link */
export type DayPhoto = { dayNumber: number; url: string }

export const SPORT_TYPES = ['Laufen', 'Radfahren', 'Krafttraining', 'Schwimmen'] as const

export const entriesApi = {
  today: () => apiRequest<DayView>('/api/entries/today'),
  day: (date: string) => apiRequest<DayView>(`/api/entries/${date}`),
  photos: () => apiRequest<{ photos: DayPhoto[] }>('/api/entries/photos'),
  history: () => apiRequest<History>('/api/entries/history'),
  update: (date: string, update: EntryUpdate) =>
    apiRequest<DayView>(`/api/entries/${date}`, { method: 'PATCH', body: JSON.stringify(update) }),
  uploadPhoto: (date: string, file: Blob) =>
    apiRequest<DayView>(`/api/entries/${date}/photo`, { method: 'PUT', body: photoForm(file) }),
  removePhoto: (date: string) => apiRequest<DayView>(`/api/entries/${date}/photo`, { method: 'DELETE' }),
  /** Deletes all entries and daily photos; today becomes DAY 1 */
  reset: () => apiRequest<void>('/api/entries/reset', { method: 'POST' }),
}
