import type { Sport } from './entries-api'

const dayFormatter = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
const dayMonthFormatter = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const weightFormatter = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })

/** "2026-12-21" → "Montag, 21. Dezember" */
export function formatDay(date: string): string {
  return dayFormatter.format(new Date(`${date}T00:00:00Z`))
}

/** "2026-12-21" → "21. Dezember" */
export function formatDayMonth(date: string): string {
  return dayMonthFormatter.format(new Date(`${date}T00:00:00Z`))
}

/** "2026-12-21" shifted by `amount` days */
export function addDays(date: string, amount: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + amount)
  return d.toISOString().slice(0, 10)
}

/** Path of a day: today lives at "/", past days at "/day/YYYY-MM-DD". */
export function dayPath(date: string, isToday = false): string {
  return isToday ? '/' : `/day/${date}`
}

/** Title of a day: "Heute – TAG 2" for today, "TAG 1" for past days */
export function dayTitle(dayNumber: number, isToday: boolean): string {
  return isToday ? `Heute – TAG ${dayNumber}` : `TAG ${dayNumber}`
}

/** 5.25 → "5,25", without a thousands separator so it can be edited */
export function formatNumber(value: number): string {
  return String(value).replace('.', ',')
}

export function formatWeight(kg: number): string {
  return `${weightFormatter.format(kg)} kg`
}

export function formatSport(sport: Sport): string {
  return `${sport.type} · ${sport.minutes} Min.`
}

/** Parses "78,4" or "78.4"; returns null for anything that is not a number. */
export function parseDecimal(text: string): number | null {
  const normalized = text.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null
  return Number(normalized)
}
