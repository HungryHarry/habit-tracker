import { describe, expect, it } from 'vitest'
import type { WeightEntry } from '../today/entries-api'
import { buildWeightChart, formatKg, weightChange } from './weight-chart'

const entries = (...list: [number, number][]): WeightEntry[] => list.map(([dayNumber, weightKg]) => ({ dayNumber, weightKg }))
const labels = (list: { label: string }[]) => list.map((item) => item.label)

describe('buildWeightChart', () => {
  it('draws the entries of wireframe 12c', () => {
    const chart = buildWeightChart(entries([1, 84.6], [2, 84.2], [3, 84.3]))
    expect(chart.line).toBe('M30 77.6 L61.1 89.2 L92.2 86.3')
    expect(chart.area).toBe('M30 77.6 L61.1 89.2 L92.2 86.3 L92.2 124 L30 124 Z')
    expect(chart.dots).toHaveLength(2)
    expect(chart.current).toEqual({ x: 92.2, y: 86.3 })
    expect(labels(chart.grid)).toEqual(['83', '84', '85', '86', '87'])
    expect(labels(chart.days)).toEqual(['Day 1', 'Day 5', 'Day 10'])
  })

  it('uses every second kilogram for a wider range (12b)', () => {
    const chart = buildWeightChart(entries([1, 84.6], [36, 82.3], [66, 80.2]))
    expect(labels(chart.grid)).toEqual(['80', '82', '84', '86'])
    expect(labels(chart.days)).toEqual(['Day 1', 'Day 40', 'Day 80'])
  })

  it('keeps the axis at Day 1 when the first entry is later', () => {
    const chart = buildWeightChart(entries([3, 84], [5, 83]))
    expect(chart.days[0]).toMatchObject({ x: 30, label: 'Day 1' })
    expect(chart.dots[0].x).toBeGreaterThan(30)
  })

  it('places a single entry on Day 1 inside the chart', () => {
    const chart = buildWeightChart(entries([1, 80]))
    expect(chart.current).toEqual({ x: 30, y: 95 })
    expect(chart.dots).toEqual([])
    expect(labels(chart.grid)).toEqual(['79', '80', '81', '82', '83'])
  })

  it.each([13, 30, 60, 120, 380])('keeps the grid labels apart (range of %i kg)', (range) => {
    const chart = buildWeightChart(entries([1, 20 + range], [2, 20]))
    expect(chart.grid.length).toBeGreaterThan(2)
    expect(chart.grid.length).toBeLessThanOrEqual(8)
  })

  it('leaves out the small dots when they would touch each other', () => {
    const daily = entries(...Array.from({ length: 66 }, (_, i): [number, number] => [i + 1, 84 - i / 20]))
    expect(buildWeightChart(daily).dots).toEqual([])
    expect(buildWeightChart(daily.slice(0, 10)).dots).toHaveLength(9)
  })
})

describe('weightChange', () => {
  it('matches the difference of the shown values', () => {
    expect(weightChange(84.6, 80.2)).toBe(-4.4)
    // Shown as 84,6 and 84,2
    expect(weightChange(84.64, 84.16)).toBe(-0.4)
  })
})

describe('formatKg', () => {
  it('always shows one decimal place', () => {
    expect(formatKg(84)).toBe('84,0 kg')
    expect(formatKg(84.25)).toBe('84,3 kg')
  })
})
