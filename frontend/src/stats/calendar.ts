import { TASK_COUNT } from '../today/entries-api'

export type DayStatus = 'done' | 'partial' | 'missed'

export const STATUS_LABEL: Record<DayStatus, string> = {
  done: 'alle Aufgaben geschafft',
  partial: 'teilweise geschafft',
  missed: 'nichts geschafft',
}

export type CalendarCell =
  | { kind: 'blank' }
  | {
      kind: 'day'
      date: string
      label: number
      isToday: boolean
      /** Between registration and today: can be opened */
      inRange: boolean
      /** null for today (until it is done) and for days outside the range */
      status: DayStatus | null
    }

/** Month as YYYY-MM, e.g. "2026-12" */
export type Month = string

export const monthOf = (date: string): Month => date.slice(0, 7)

export function shiftMonth(month: Month, amount: number): Month {
  const [year, m] = month.split('-').map(Number)
  const index = year * 12 + (m - 1) + amount
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

const monthFormatter = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** "2026-12" → "Dezember 2026" */
export function formatMonth(month: Month): string {
  return monthFormatter.format(new Date(`${month}-01T00:00:00Z`))
}

export function statusOf(completedCount: number): DayStatus {
  if (completedCount >= TASK_COUNT) return 'done'
  return completedCount > 0 ? 'partial' : 'missed'
}

/** Cells of a month, starting on Monday (blank cells before the 1st). */
export function buildMonth(
  month: Month,
  { firstDay, today, counts }: { firstDay: string; today: string; counts: ReadonlyMap<string, number> },
): CalendarCell[] {
  const start = new Date(`${month}-01T00:00:00Z`)
  const leading = (start.getUTCDay() + 6) % 7
  const length = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate()

  const cells: CalendarCell[] = Array.from({ length: leading }, () => ({ kind: 'blank' }))
  for (let d = 1; d <= length; d++) {
    const date = `${month}-${String(d).padStart(2, '0')}`
    const inRange = date >= firstDay && date <= today
    const isToday = date === today
    const count = counts.get(date) ?? 0
    let status: DayStatus | null = null
    if (inRange && !isToday) status = statusOf(count)
    else if (isToday && statusOf(count) === 'done') status = 'done'
    cells.push({ kind: 'day', date, label: d, isToday, inRange, status })
  }
  return cells
}
