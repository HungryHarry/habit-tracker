import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyDay, renderApp, signedIn } from '../test/render-app'

afterEach(() => {
  vi.unstubAllGlobals()
})

const fullEntry = {
  pagesRead: 12,
  hasPhoto: true,
  weightKg: 78.4,
  sport: { type: 'Laufen', minutes: 30 },
  mobilityMinutes: 15,
  photoUrl: 'https://storage.example/photo.jpg',
}

const day1 = { date: '2026-12-20', dayNumber: 1, isToday: false, completedCount: 5, done: true, entry: fullEntry }
const day1Partial = {
  ...day1,
  completedCount: 3,
  done: false,
  entry: { ...fullEntry, hasPhoto: false, photoUrl: null, sport: null },
}

function backend(past: unknown) {
  return (path: string) => (path === '/api/entries/2026-12-20' ? { status: 200, body: past } : signedIn(path))
}

describe('Past days', () => {
  it('labels today with "Heute" and its DAY number', async () => {
    renderApp('/', (path) => signedIn(path))
    expect(await screen.findByRole('heading', { name: 'Heute – DAY 2' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nächster Tag' })).toBeDisabled()
  })

  it('goes back to yesterday and forward to today with the arrows', async () => {
    renderApp('/', backend(day1))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Vorheriger Tag' }))
    expect(await screen.findByRole('heading', { name: 'DAY 1' })).toBeInTheDocument()
    expect(screen.getByText('Sonntag, 20. Dezember')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vorheriger Tag' })).toBeDisabled()

    // Today's entry comes from /today: the past page hands over to "/"
    await user.click(screen.getByRole('button', { name: 'Nächster Tag' }))
    expect(await screen.findByRole('heading', { name: 'Heute – DAY 2' })).toBeInTheDocument()
  })

  it('shows a completed past day with its entries, read-only', async () => {
    renderApp('/day/2026-12-20', backend(day1))
    const user = userEvent.setup()

    expect(await screen.findByText('Diesen Tag hast du gerockt!')).toBeInTheDocument()
    expect(screen.getByText('Laufen · 30 Min.')).toBeInTheDocument()
    expect(screen.getByText('78,4 kg')).toBeInTheDocument()
    expect(screen.queryByText(/Antippen zum Korrigieren/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'ansehen' }))
    const sheet = screen.getByRole('dialog', { name: 'Tagesfoto' })
    expect(within(sheet).getByRole('img', { name: 'Tagesfoto' })).toHaveAttribute('src', fullEntry.photoUrl)
  })

  it('shows an incomplete past day without editing', async () => {
    const { fetchMock } = renderApp('/day/2026-12-20', backend(day1Partial))
    const user = userEvent.setup()

    expect(await screen.findByText('3 von 5 erledigt')).toBeInTheDocument()
    expect(screen.queryByText('Bearbeitbar bis 23:59')).not.toBeInTheDocument()
    expect(screen.getAllByRole('img', { name: 'erledigt, nicht mehr änderbar' })).toHaveLength(3)
    expect(screen.getAllByRole('img', { name: 'offen, nicht mehr änderbar' })).toHaveLength(2)

    // Rows are not buttons: nothing opens and nothing is saved
    expect(screen.queryByRole('button', { name: /^Lesen/ })).not.toBeInTheDocument()
    await user.click(screen.getByText('Lesen'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === 'PATCH')).toBe(false)
  })

  it('keeps the "Heute" tab active on past days', async () => {
    renderApp('/day/2026-12-20', backend(day1))
    await screen.findByRole('heading', { name: 'DAY 1' })
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' })
    expect(within(nav).getByRole('link', { name: 'Heute' })).toHaveAttribute('aria-current', 'page')
  })

  it('sends days outside the range back to today', async () => {
    renderApp('/day/2020-01-01', (path) =>
      path === '/api/entries/2020-01-01' ? { status: 404, body: { code: 'DAY_NOT_AVAILABLE' } } : signedIn(path, emptyDay),
    )
    expect(await screen.findByRole('heading', { name: 'Heute – DAY 2' })).toBeInTheDocument()
  })
})
