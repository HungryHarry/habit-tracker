import { describe, expect, it } from 'vitest'
import { buildMonth, formatMonth, shiftMonth, type CalendarCell } from './calendar'

const day = (cells: CalendarCell[], label: number) => cells.find((c) => c.kind === 'day' && c.label === label)

describe('calendar', () => {
  const range = {
    firstDay: '2026-12-18',
    today: '2026-12-21',
    counts: new Map([
      ['2026-12-18', 5],
      ['2026-12-19', 2],
      ['2026-12-21', 3],
    ]),
  }

  it('starts the week on Monday', () => {
    // 1 Dec 2026 is a Tuesday
    const cells = buildMonth('2026-12', range)
    expect(cells[0]).toEqual({ kind: 'blank' })
    expect(cells[1]).toMatchObject({ kind: 'day', label: 1 })
    expect(cells.filter((c) => c.kind === 'day')).toHaveLength(31)
  })

  it('marks days since registration and leaves an open today without status', () => {
    const cells = buildMonth('2026-12', range)
    expect(day(cells, 17)).toMatchObject({ inRange: false, status: null })
    expect(day(cells, 18)).toMatchObject({ inRange: true, status: 'done' })
    expect(day(cells, 19)).toMatchObject({ status: 'partial' })
    expect(day(cells, 20)).toMatchObject({ status: 'missed' })
    expect(day(cells, 21)).toMatchObject({ isToday: true, inRange: true, status: null })
    expect(day(cells, 22)).toMatchObject({ inRange: false, status: null })
  })

  it('shows today as done once all tasks are done', () => {
    const cells = buildMonth('2026-12', { ...range, counts: new Map([['2026-12-21', 5]]) })
    expect(day(cells, 21)).toMatchObject({ isToday: true, status: 'done' })
  })

  it('moves between months and formats them', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
    expect(formatMonth('2026-12')).toBe('Dezember 2026')
  })
})
