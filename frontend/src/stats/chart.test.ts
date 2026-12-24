import { describe, expect, it } from 'vitest'
import type { WeightEntry } from '../today/entries-api'
import { buildTotalChart, buildWeightChart, formatKg, totalOf, weightChange } from './chart'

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
    expect(labels(chart.days)).toEqual(['Tag 1', 'Tag 5', 'Tag 10'])
  })

  it('uses every second kilogram for a wider range (12b)', () => {
    const chart = buildWeightChart(entries([1, 84.6], [36, 82.3], [66, 80.2]))
    expect(labels(chart.grid)).toEqual(['80', '82', '84', '86'])
    expect(labels(chart.days)).toEqual(['Tag 1', 'Tag 40', 'Tag 80'])
  })

  it('keeps the axis at Day 1 when the first entry is later', () => {
    const chart = buildWeightChart(entries([3, 84], [5, 83]))
    expect(chart.days[0]).toMatchObject({ x: 30, label: 'Tag 1' })
    expect(chart.dots[0].x).toBeGreaterThan(30)
  })

  it('places a single entry on Day 1 inside the chart', () => {
    const chart = buildWeightChart(entries([1, 80]))
    expect(chart.current).toEqual({ x: 30, y: 95 })
    expect(chart.dots).toEqual([])
    expect(labels(chart.grid)).toEqual(['79', '80', '81', '82', '83'])
  })

  it.each([13, 30, 60, 120, 380, 900_000])('keeps the grid labels apart (range of %i kg)', (range) => {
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

describe('buildTotalChart', () => {
  const values = (...list: [number, number][]) => list.map(([dayNumber, value]) => ({ dayNumber, value }))

  it('adds up the pages of wireframe 10d', () => {
    const chart = buildTotalChart(values([1, 18], [2, 15], [4, 10], [6, 22], [10, 12]), 10)
    expect(labels(chart.grid)).toEqual(['0', '20', '40', '60', '80'])
    expect(labels(chart.days)).toEqual(['Tag 1', 'Tag 10', 'Tag 20'])
    expect(chart.line.startsWith('M30 97.9 L44.7 76.2 L59.5 76.2 L')).toBe(true)
    expect(chart.dots).toHaveLength(4)
    expect(chart.current).toEqual({ x: 162.6, y: 12.3 })
  })

  it('stays level up to today after the last entry', () => {
    const chart = buildTotalChart(values([1, 10]), 5)
    expect(chart.current.y).toBe(chart.dots[0].y)
    expect(chart.current.x).toBeGreaterThan(chart.dots[0].x)
  })

  it.each([
    [0.5, ['0', '1']],
    [7000, ['0', '2.000', '4.000', '6.000', '8.000']],
    [70_000, ['0', '20k', '40k', '60k', '80k']],
    [1_400_000, ['0', '0,5M', '1M', '1,5M']],
  ])('has short labels for a total of %d', (total, expected) => {
    expect(labels(buildTotalChart(values([1, total]), 1).grid)).toEqual(expected)
  })

  it('leaves out the dots when there are too many', () => {
    const daily = values(...Array.from({ length: 66 }, (_, i): [number, number] => [i + 1, 10]))
    expect(buildTotalChart(daily, 66).dots).toEqual([])
  })
})

describe('totalOf', () => {
  it('has no rounding errors', () => {
    expect(totalOf([{ dayNumber: 1, value: 0.1 }, { dayNumber: 2, value: 0.2 }])).toBe(0.3)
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
