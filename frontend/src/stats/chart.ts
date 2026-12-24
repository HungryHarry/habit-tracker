import type { WeightEntry } from '../today/entries-api'

/** Drawing area inside the 318 × 150 view box (wireframe 10d) */
const LEFT = 30
const RIGHT = 310
const TOP = 8
const BOTTOM = 124

/** Below this average distance the small dots would merge into a thick line */
const MIN_DOT_DISTANCE = 8

type Point = { x: number; y: number }

export type Chart = {
  line: string
  area: string
  /** Days with an entry, without the last point; empty when they are too close together */
  dots: Point[]
  current: Point
  grid: { y: number; label: string }[]
  days: { x: number; label: string; anchor: 'start' | 'middle' | 'end' }[]
}

const round = (value: number) => Math.round(value * 10) / 10

/** Smallest of 1, 2, 5, 10, 20, 50 … that needs at most `maxSteps` steps, so that the labels never overlap. */
function gridStep(range: number, maxSteps: number): number {
  for (let power = 1; ; power *= 10) {
    const step = [1, 2, 5].find((n) => range / (n * power) <= maxSteps)
    if (step) return step * power
  }
}

const axisFormatter = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })

/** Short enough for the space left of the chart: 8000 → "8.000", 20000 → "20k", 1500000 → "1,5M" */
function axisLabel(value: number, max: number): string {
  if (max >= 1_000_000) return value === 0 ? '0' : `${axisFormatter.format(value / 1_000_000)}M`
  if (max >= 10_000) return value === 0 ? '0' : `${axisFormatter.format(value / 1000)}k`
  return axisFormatter.format(value)
}

/** Day axis from Day 1; always ends on a full ten with some room after the last day. */
function dayAxis(lastDay: number) {
  const end = Math.ceil((lastDay + 5) / 10) * 10
  const x = (day: number) => round(LEFT + ((day - 1) / (end - 1)) * (RIGHT - LEFT))
  const days: Chart['days'] = [
    { x: LEFT, label: 'Tag 1', anchor: 'start' },
    { x: x(end / 2), label: `Tag ${end / 2}`, anchor: 'middle' },
    { x: RIGHT, label: `Tag ${end}`, anchor: 'end' },
  ]
  return { x, days }
}

function gridLines(min: number, max: number, step: number, y: (value: number) => number): Chart['grid'] {
  const grid = []
  for (let value = Math.ceil(min / step) * step; value <= max; value += step) grid.push({ y: y(value), label: axisLabel(value, max) })
  return grid
}

function toChart(points: Point[], dots: Point[], rest: Pick<Chart, 'grid' | 'days'>): Chart {
  const first = points[0]
  const current = points[points.length - 1]
  const line = `M${points.map((p) => `${p.x} ${p.y}`).join(' L')}`
  const dotsFit = dots.every((dot, i) => i === 0 || dot.x > dots[i - 1].x) && current.x - (dots[0]?.x ?? current.x) >= MIN_DOT_DISTANCE * dots.length
  return { line, area: `${line} L${current.x} ${BOTTOM} L${first.x} ${BOTTOM} Z`, dots: dotsFit ? dots : [], current, ...rest }
}

/** Course of a weight; needs at least one entry. */
export function buildWeightChart(weights: WeightEntry[]): Chart {
  const values = weights.map((w) => w.weightKg)
  const min = Math.max(0, Math.floor(Math.min(...values) - 1))
  const max = Math.max(Math.ceil(Math.max(...values) + 1), min + 4)
  const y = (kg: number) => round(BOTTOM - ((kg - min) / (max - min)) * (BOTTOM - TOP))

  const { x, days } = dayAxis(weights[weights.length - 1].dayNumber)
  const points = weights.map((w) => ({ x: x(w.dayNumber), y: y(w.weightKg) }))
  const step = max - min <= 5 ? 1 : Math.max(2, gridStep(max - min, 7))
  return toChart(points, points.slice(0, -1), { grid: gridLines(min, max, step, y), days })
}

export type DayValue = { dayNumber: number; value: number }

/** Without the rounding errors of adding decimals like 0.1 + 0.2 */
export const totalOf = (values: DayValue[]) => Math.round(values.reduce((sum, { value }) => sum + value, 0) * 100) / 100

/** Values added up from Day 1 to `today` (a day number); needs at least one value. */
export function buildTotalChart(values: DayValue[], today: number): Chart {
  const total = totalOf(values)
  const step = gridStep(total, 4)
  const max = Math.max(1, Math.ceil(total / step)) * step
  const y = (value: number) => round(BOTTOM - (value / max) * (BOTTOM - TOP))

  const lastDay = Math.max(today, values[values.length - 1].dayNumber)
  const { x, days } = dayAxis(lastDay)
  const byDay = new Map(values.map(({ dayNumber, value }) => [dayNumber, value]))
  const points: Point[] = []
  const dots: Point[] = []
  let sum = 0
  for (let day = 1; day <= lastDay; day++) {
    sum += byDay.get(day) ?? 0
    const point = { x: x(day), y: y(sum) }
    points.push(point)
    if (byDay.has(day) && day < lastDay) dots.push(point)
  }
  return toChart(points, dots, { grid: gridLines(0, max, step, y), days })
}

const formatter = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** 84.6 → "84,6 kg", always with one decimal place */
export const formatKg = (kg: number) => `${formatter.format(kg)} kg`

/** Difference of the values as they are shown, so that the numbers on the card add up. */
export const weightChange = (from: number, to: number) => (Math.round(to * 10) - Math.round(from * 10)) / 10
