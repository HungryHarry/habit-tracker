import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp, signedIn } from '../test/render-app'

afterEach(() => {
  vi.unstubAllGlobals()
})

const history = {
  firstDay: '2026-11-29',
  today: '2026-12-21',
  days: [
    { date: '2026-11-29', completedCount: 5 },
    { date: '2026-12-20', completedCount: 5 },
    { date: '2026-12-19', completedCount: 2 },
  ],
  summary: { total: 22, done: 2, partial: 1, missed: 19 },
}

const pastDay = {
  date: '2026-12-19',
  dayNumber: 21,
  isToday: false,
  completedCount: 2,
  done: false,
  entry: { pagesRead: 10, hasPhoto: false, weightKg: 80, sport: null, mobilityMinutes: null, photoUrl: null },
}

function backend(path: string) {
  if (path === '/api/entries/history') return { status: 200, body: history }
  if (path === '/api/entries/2026-12-19') return { status: 200, body: pastDay }
  return signedIn(path)
}

describe('StatsPage', () => {
  it('is a tab in the navigation', async () => {
    renderApp('/', backend)
    const user = userEvent.setup()
    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' })
    await user.click(within(nav).getByRole('link', { name: 'Stats' }))
    expect(await screen.findByRole('heading', { name: 'Stats' })).toBeInTheDocument()
  })

  it('shows the current month with the status of each day and the counters', async () => {
    renderApp('/stats', backend)

    expect(await screen.findByRole('heading', { name: 'Dezember 2026' })).toBeInTheDocument()
    const calendar = screen.getByRole('region', { name: 'Kalender' })
    expect(within(calendar).getByRole('button', { name: 'Sonntag, 20. Dezember, alle Aufgaben geschafft' })).toBeInTheDocument()
    expect(within(calendar).getByRole('button', { name: 'Samstag, 19. Dezember, teilweise geschafft' })).toBeInTheDocument()
    expect(within(calendar).getByRole('button', { name: 'Freitag, 18. Dezember, nichts geschafft' })).toBeInTheDocument()
    expect(within(calendar).getByRole('button', { name: 'Montag, 21. Dezember, heute' })).toBeInTheDocument()
    // Future days cannot be opened
    expect(within(calendar).queryByRole('button', { name: /22\. Dezember/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nächster Monat' })).toBeDisabled()

    const summary = screen.getByRole('region', { name: 'Zusammenfassung' })
    expect(within(summary).getByText('2/22')).toBeInTheDocument()
    expect(within(summary).getByText('1/22')).toBeInTheDocument()
    expect(within(summary).getByText('19/22')).toBeInTheDocument()
  })

  it('goes back to the month of registration and stops there', async () => {
    renderApp('/stats', backend)
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Vorheriger Monat' }))
    expect(screen.getByRole('heading', { name: 'November 2026' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vorheriger Monat' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Sonntag, 29. November, alle Aufgaben geschafft' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Heute' }))
    expect(screen.getByRole('heading', { name: 'Dezember 2026' })).toBeInTheDocument()
  })

  it('opens a day from the calendar', async () => {
    renderApp('/stats', backend)
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Samstag, 19. Dezember, teilweise geschafft' }))
    expect(await screen.findByRole('heading', { name: 'DAY 21' })).toBeInTheDocument()
    expect(screen.getByText('2 von 5 erledigt')).toBeInTheDocument()
  })
})
