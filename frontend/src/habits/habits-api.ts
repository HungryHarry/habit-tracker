import { apiRequest } from '../lib/api'

export type Habit = {
  /** Key of a built-in habit or id of an own one */
  key: string
  name: string
  unit: string
  own: boolean
  /** One of the 5 habits that apply today */
  selected: boolean
}

export type HabitsView = { habits: Habit[]; maxOwn: number }

export const HABITS_QUERY_KEY = ['habits']

/** Units offered for a new habit; any other text is possible as a custom unit */
export const UNITS = ['Minuten', 'kg', 'Stück', 'km', 'Schritte'] as const

export const habitsApi = {
  list: () => apiRequest<HabitsView>('/api/habits'),
  create: (name: string, unit: string) =>
    apiRequest<HabitsView>('/api/habits', { method: 'POST', body: JSON.stringify({ name, unit }) }),
  remove: (id: string) => apiRequest<HabitsView>(`/api/habits/${id}`, { method: 'DELETE' }),
  select: (habits: string[]) =>
    apiRequest<HabitsView>('/api/habits/selection', { method: 'PUT', body: JSON.stringify({ habits }) }),
}
