import type { QueryClient } from '@tanstack/react-query'
import { HISTORY_QUERY_KEY, TODAY_QUERY_KEY, type DayView, type History } from '../today/entries-api'
import { addDays } from '../today/format'
import type { User } from './api'

/**
 * Last known data of the signed-in user, kept on the device so the app can
 * show it at once while the backend wakes up (ADR-13).
 *
 * It holds no tokens and no signed photo links (they expire anyway), and it is
 * deleted on sign-out. Everything in it is only for display: the backend still
 * checks every request.
 */
type Snapshot = {
  user: User
  today?: DayView
  history?: History
}

const STORAGE_KEY = 'habit-tracker:snapshot:v1'

const berlinDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' })

/** Storage can be blocked, full or hold broken data; the app then simply starts without a snapshot. */
function read(): Snapshot | null {
  try {
    const snapshot = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Snapshot | null
    return snapshot?.user?.id ? snapshot : null
  } catch {
    return null
  }
}

function write(snapshot: Snapshot): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  } catch {
    // Not essential
  }
}

export function clearSnapshot(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Not essential
  }
}

export function snapshotUserId(): string | null {
  return read()?.user.id ?? null
}

/** Remembers the user; data of a different user is dropped. */
export function saveUser(user: User): void {
  const previous = read()
  write({ ...(previous?.user.id === user.id ? previous : {}), user: { ...user, avatarUrl: null } })
}

/** Forgets the entries but keeps the user (after a tracker reset). */
export function clearSnapshotEntries(): void {
  const snapshot = read()
  if (snapshot) write({ user: snapshot.user })
}

/** Keeps the snapshot up to date with what the server sends. Returns a function that stops it. */
export function watchQueries(queryClient: QueryClient): () => void {
  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return
    const [scope, name] = event.query.queryKey
    if (scope !== TODAY_QUERY_KEY[0] || (name !== TODAY_QUERY_KEY[1] && name !== HISTORY_QUERY_KEY[1])) return

    const snapshot = read()
    if (!snapshot) return // signed out in the meantime
    const today = queryClient.getQueryData<DayView>(TODAY_QUERY_KEY)
    const history = queryClient.getQueryData<History>(HISTORY_QUERY_KEY)
    write({
      user: snapshot.user,
      today: today ? { ...today, entry: { ...today.entry, photoUrl: null } } : snapshot.today,
      history: history ?? snapshot.history,
    })
  })
}

/**
 * The stored day, moved on to the current date: on a new day the list starts
 * empty and the DAY number continues, until the server answers.
 */
function moveToDate(day: DayView, date: string): DayView | undefined {
  if (day.date === date) return day
  const days = Math.round((Date.parse(date) - Date.parse(day.date)) / 86_400_000)
  if (!(days > 0) || addDays(day.date, days) !== date) return undefined
  return {
    date,
    dayNumber: day.dayNumber + days,
    isToday: true,
    completedCount: 0,
    done: false,
    previousWeightKg: day.entry.weightKg ?? day.previousWeightKg ?? null,
    habits: day.habits?.map((habit) => ({ ...habit, done: false, value: null })),
    entry: { pagesRead: null, hasPhoto: false, weightKg: null, sport: null, mobilityMinutes: null, photoUrl: null },
  }
}

/** Fills the query cache from the snapshot and returns its user, or null without a snapshot. */
export function restoreSnapshot(queryClient: QueryClient, now = new Date()): User | null {
  const snapshot = read()
  if (!snapshot) return null
  const date = berlinDay.format(now)
  const today = snapshot.today && moveToDate(snapshot.today, date)
  // updatedAt 0: outdated from the start, so the pages ask the server right away
  if (today) queryClient.setQueryData<DayView>(TODAY_QUERY_KEY, today, { updatedAt: 0 })
  // The counters depend on the current day, so an older calendar is not shown
  if (snapshot.history?.today === date) queryClient.setQueryData<History>(HISTORY_QUERY_KEY, snapshot.history, { updatedAt: 0 })
  return snapshot.user
}
