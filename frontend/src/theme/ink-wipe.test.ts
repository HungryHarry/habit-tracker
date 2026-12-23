import { afterEach, describe, expect, it, vi } from 'vitest'
import { inkWipe } from './ink-wipe'

const root = document.documentElement
type Patched = { startViewTransition?: unknown; animate?: unknown }

function setup({ reducedMotion = false } = {}) {
  vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }))
  const start = vi.fn((update: () => void) => {
    update()
    return { ready: Promise.resolve() }
  })
  const animate = vi.fn()
  ;(document as Patched).startViewTransition = start
  ;(root as Patched).animate = animate
  return { start, animate }
}

afterEach(() => {
  vi.unstubAllGlobals()
  delete (document as Patched).startViewTransition
  delete (root as Patched).animate
})

describe('inkWipe', () => {
  it('spreads the new look with shapes the browser can blend', async () => {
    const { animate } = setup()
    const update = vi.fn()
    inkWipe(root, update)
    expect(update).toHaveBeenCalledOnce()
    await vi.waitFor(() => expect(animate).toHaveBeenCalledOnce())

    const { clipPath } = animate.mock.calls[0][0] as { clipPath: string[] }
    // Paths only blend into each other when they have the same commands
    const commands = clipPath.map((path) => path.replace(/[^MCZ]/g, ''))
    expect(new Set(commands).size).toBe(1)
    expect(clipPath.join()).not.toContain('NaN')
  })

  it('changes at once when the user prefers less motion', () => {
    const { start } = setup({ reducedMotion: true })
    const update = vi.fn()
    inkWipe(root, update)
    expect(update).toHaveBeenCalledOnce()
    expect(start).not.toHaveBeenCalled()
  })

  it('changes at once in browsers without view transitions', () => {
    const update = vi.fn()
    inkWipe(root, update)
    expect(update).toHaveBeenCalledOnce()
  })
})
