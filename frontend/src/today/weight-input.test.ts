import { describe, expect, it } from 'vitest'
import { stepWeight, weightText } from './weight-input'

describe('weightText', () => {
  it('shows one decimal place, or two when needed', () => {
    expect(weightText(78)).toBe('78,0')
    expect(weightText(78.45)).toBe('78,45')
  })
})

describe('stepWeight', () => {
  it('moves by exactly 0.1 kg', () => {
    expect(stepWeight('78,4', 1, 70)).toBe('78,5')
    expect(stepWeight('78,0', -1, 70)).toBe('77,9')
    expect(stepWeight('78,45', 1, 70)).toBe('78,55')
  })

  it('has no rounding rest after many steps', () => {
    let text = '78,4'
    for (let i = 0; i < 30; i++) text = stepWeight(text, 1, 70)
    expect(text).toBe('81,4')
  })

  it('stays between 20 and 400 kg', () => {
    expect(stepWeight('20,0', -1, 70)).toBe('20,0')
    expect(stepWeight('399,95', 1, 70)).toBe('400,0')
    expect(stepWeight('7', 1, 70)).toBe('20,0')
  })

  it('starts from the last weight when the field holds no number', () => {
    expect(stepWeight('', 1, 78.4)).toBe('78,5')
  })
})
