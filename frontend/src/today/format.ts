import type { Sport } from './entries-api'

const dayFormatter = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
const weightFormatter = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })

/** "2026-12-21" → "Montag, 21. Dezember" */
export function formatDay(date: string): string {
  return dayFormatter.format(new Date(`${date}T00:00:00Z`))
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
