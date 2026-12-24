import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyDay, renderApp, signedIn } from '../test/render-app'

const doneDay = {
  ...emptyDay,
  completedCount: 5,
  done: true,
  entry: { pagesRead: 12, hasPhoto: true, weightKg: 78.4, sport: { type: 'Laufen', minutes: 30 }, mobilityMinutes: 15, photoUrl: null },
}
const almostDone = { ...doneDay, completedCount: 4, done: false, entry: { ...doneDay.entry, mobilityMinutes: null } }

const layers = (name: string) => document.querySelectorAll(`[data-celebration="${name}"]`)
const popper = () => screen.findByRole('button', { name: 'Konfetti abfeuern' })

let finish: () => void

beforeEach(() => {
  // jsdom has no Web Animations API
  const finished = new Promise<void>((resolve) => (finish = resolve))
  Element.prototype.animate = vi.fn(() => ({ finished }) as unknown as Animation)
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})

afterEach(async () => {
  finish()
  await waitFor(() => expect(document.querySelector('[data-celebration]')).toBeNull())
  Reflect.deleteProperty(Element.prototype, 'animate')
  vi.unstubAllGlobals()
})

describe('DoneBanner', () => {
  it('celebrates once when the last task gets done', async () => {
    renderApp('/', (path) => (path === '/api/entries/2026-12-21' ? { status: 200, body: doneDay } : signedIn(path, almostDone)))
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /^Stretching/ }))
    expect(layers('confetti')).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    await popper()
    expect(layers('confetti')).toHaveLength(1)

    // Correcting a value of a completed day is no reason for more
    await user.click(screen.getByRole('button', { name: /^Lesen/ }))
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(layers('confetti')).toHaveLength(1)
  })

  it('stays calm when a completed day is opened, and fires on a tap', async () => {
    renderApp('/', (path) => signedIn(path, doneDay))
    const button = await popper()
    expect(layers('confetti')).toHaveLength(0)

    await userEvent.click(button)
    expect(layers('confetti')).toHaveLength(1)
    finish()
    await waitFor(() => expect(layers('confetti')).toHaveLength(0))
  })

  it('sends a unicorn on every 7th tap', async () => {
    renderApp('/', (path) => signedIn(path, doneDay))
    const button = await popper()
    const user = userEvent.setup()

    for (let i = 0; i < 6; i++) await user.click(button)
    expect(layers('unicorn')).toHaveLength(0)
    await user.click(button)
    expect(layers('unicorn')).toHaveLength(1)
    for (let i = 0; i < 7; i++) await user.click(button)
    expect(layers('unicorn')).toHaveLength(2)
  })
})
