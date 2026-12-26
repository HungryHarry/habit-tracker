import { describe, expect, it } from 'vitest'
import { markerPath, scoreColor, scoreLevel } from './score'

describe('scoreLevel', () => {
  it.each([
    [0, 'Im Aufbau'],
    [49, 'Im Aufbau'],
    [50, 'Auf Kurs'],
    [79, 'Auf Kurs'],
    [80, 'Im Flow'],
    [100, 'Im Flow'],
  ])('%i is "%s"', (score, level) => {
    expect(scoreLevel(score)).toBe(level)
  })
})

describe('scoreColor', () => {
  it('mixes the neighboring color tokens', () => {
    expect(scoreColor(0)).toBe('color-mix(in srgb, var(--color-score-60) 0.0%, var(--color-score-0))')
    expect(scoreColor(30)).toBe('color-mix(in srgb, var(--color-score-60) 50.0%, var(--color-score-0))')
    expect(scoreColor(100)).toBe('color-mix(in srgb, var(--color-score-100) 100.0%, var(--color-score-70))')
  })
})

describe('markerPath', () => {
  it('points at the top of the dial for 50', () => {
    expect(markerPath(50)).toContain('L159.00 34.00 Z')
  })

  it('stays on the scale at both ends', () => {
    expect(markerPath(0)).toBe(markerPath(4))
    expect(markerPath(100)).toBe(markerPath(96))
  })
})
