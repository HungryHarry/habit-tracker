import type { WeightEntry } from '../today/entries-api'

/** Drawing area inside the 318 × 150 view box (wireframes 12b, 12c and 12d) */
const LEFT = 30
const RIGHT = 310
const TOP = 8
const BOTTOM = 124

/** Below this average distance the small dots would merge into a thick line */
const MIN_DOT_DISTANCE = 8

type Point = { x: number; y: number }

export type WeightChart = {
  line: string
  area: string
  /** All entries but the last; empty when they are too close together */
  dots: Point[]
  current: Point
  grid: { y: number; label: string }[]
  days: { x: number; label: string; anchor: 'start' | 'middle' | 'end' }[]
}

const round = (value: number) => Math.round(value * 10) / 10

/** Whole kilograms between two grid lines, so that the labels never overlap. */
function gridStep(range: number): number {
  if (range <= 5) return 1
  return [2, 5, 10, 20].find((step) => range / step <= 7) ?? 50
}

/** Scale, line and labels of the weight chart; needs at least one entry. */
export function buildWeightChart(weights: WeightEntry[]): WeightChart {
  const values = weights.map((w) => w.weightKg)
  const min = Math.floor(Math.min(...values) - 1)
  const max = Math.max(Math.ceil(Math.max(...values) + 1), min + 4)
  // Always ends on a full ten with some room after the last entry
  const lastDay = Math.ceil((weights[weights.length - 1].dayNumber + 5) / 10) * 10

  const x = (day: number) => round(LEFT + ((day - 1) / (lastDay - 1)) * (RIGHT - LEFT))
  const y = (kg: number) => round(BOTTOM - ((kg - min) / (max - min)) * (BOTTOM - TOP))

  const points = weights.map((w) => ({ x: x(w.dayNumber), y: y(w.weightKg) }))
  const first = points[0]
  const current = points[points.length - 1]
  const line = `M${points.map((p) => `${p.x} ${p.y}`).join(' L')}`

  const step = gridStep(max - min)
  const grid = []
  for (let kg = Math.ceil(min / step) * step; kg <= max; kg += step) grid.push({ y: y(kg), label: String(kg) })

  const dotsFit = current.x - first.x >= MIN_DOT_DISTANCE * (points.length - 1)

  return {
    line,
    area: `${line} L${current.x} ${BOTTOM} L${first.x} ${BOTTOM} Z`,
    dots: dotsFit ? points.slice(0, -1) : [],
    current,
    grid,
    days: [
      { x: LEFT, label: 'Day 1', anchor: 'start' },
      { x: x(lastDay / 2), label: `Day ${lastDay / 2}`, anchor: 'middle' },
      { x: RIGHT, label: `Day ${lastDay}`, anchor: 'end' },
    ],
  }
}

const formatter = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** 84.6 → "84,6 kg", always with one decimal place */
export const formatKg = (kg: number) => `${formatter.format(kg)} kg`

/** Difference of the values as they are shown, so that the numbers on the card add up. */
export const weightChange = (from: number, to: number) => (Math.round(to * 10) - Math.round(from * 10)) / 10
