import { describe, expect, it } from 'vitest'
import { fitPhoto } from './slideshow-video'

describe('fitPhoto', () => {
  it('shows a 3:4 photo in full width with a margin above and below', () => {
    expect(fitPhoto(1200, 1600)).toEqual({ width: 1080, height: 1440, x: 0, y: 240 })
  })

  it('never crops a very tall photo', () => {
    expect(fitPhoto(500, 1600)).toEqual({ width: 600, height: 1920, x: 240, y: 0 })
  })

  it('shows a landscape photo completely', () => {
    expect(fitPhoto(1600, 1200)).toEqual({ width: 1080, height: 810, x: 0, y: 555 })
  })
})
