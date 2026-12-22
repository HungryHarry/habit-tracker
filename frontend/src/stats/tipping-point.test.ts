import { describe, expect, it } from 'vitest'
import { habitLevel, percentOf } from './tipping-point'

const summary = (done: number, partial: number, missed: number) => ({ total: done + partial + missed, done, partial, missed })

describe('habitLevel', () => {
  it('is perfect when perfect days alone are above 80 %', () => {
    expect(habitLevel(summary(54, 4, 8))).toBe('perfect')
    expect(habitLevel(summary(1, 0, 0))).toBe('perfect')
  })

  it('is good when only perfect and good days together are above 80 %', () => {
    expect(habitLevel(summary(2, 1, 0))).toBe('good')
    expect(habitLevel(summary(0, 9, 1))).toBe('good')
  })

  it('is below in all other cases', () => {
    expect(habitLevel(summary(3, 3, 4))).toBe('below')
    expect(habitLevel(summary(0, 0, 5))).toBe('below')
  })

  it('does not count exactly 80 % as above', () => {
    expect(habitLevel(summary(4, 1, 0))).toBe('good')
    expect(habitLevel(summary(4, 0, 1))).toBe('below')
    expect(habitLevel(summary(2, 2, 1))).toBe('below')
  })

  it('uses the exact share, not the rounded one', () => {
    // 80.2 % is displayed as 80 % but is above the tipping point
    expect(habitLevel(summary(81, 0, 20))).toBe('perfect')
    // 79.8 % is displayed as 80 % too
    expect(habitLevel(summary(79, 0, 20))).toBe('below')
  })

  it('is below while no day counts yet', () => {
    expect(habitLevel(summary(0, 0, 0))).toBe('below')
  })
})

describe('percentOf', () => {
  it('returns the exact share and 0 without days', () => {
    expect(percentOf(54, 66)).toBeCloseTo(81.818, 3)
    expect(percentOf(0, 0)).toBe(0)
  })
})
