import { apiRequest } from '../lib/api'

export type Sport = { type: string; minutes: number }

export type EntryValues = {
  pagesRead: number | null
  hasPhoto: boolean
  weightKg: number | null
  sport: Sport | null
  mobilityMinutes: number | null
}

export type DayView = {
  date: string
  completedCount: number
  done: boolean
  entry: EntryValues
}

export type EntryUpdate = Partial<{
  pagesRead: number | null
  weightKg: number | null
  sport: Sport | null
  mobilityMinutes: number | null
}>

export const TASK_COUNT = 5

export const TODAY_QUERY_KEY = ['entries', 'today']

export const SPORT_TYPES = ['Laufen', 'Radfahren', 'Krafttraining', 'Schwimmen'] as const

export const entriesApi = {
  today: () => apiRequest<DayView>('/api/entries/today'),
  update: (date: string, update: EntryUpdate) =>
    apiRequest<DayView>(`/api/entries/${date}`, { method: 'PATCH', body: JSON.stringify(update) }),
}
