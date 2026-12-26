import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp, signedIn } from '../test/render-app'
import type { HistorySummary } from '../today/entries-api'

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
  weights: [
    { dayNumber: 1, weightKg: 84.6 },
    { dayNumber: 2, weightKg: 84.2 },
    { dayNumber: 3, weightKg: 84.3 },
  ],
  summary: { total: 22, done: 2, partial: 1, missed: 19, score: 10 },
}

const pastDay = {
  date: '2026-12-19',
  dayNumber: 21,
  isToday: false,
  completedCount: 2,
  done: false,
  entry: { pagesRead: 10, hasPhoto: false, weightKg: 80, sport: null, mobilityMinutes: null, photoUrl: null },
}

function backend(path: string, summary: HistorySummary = history.summary) {
  if (path === '/api/entries/history') return { status: 200, body: { ...history, summary } }
  if (path === '/api/entries/2026-12-19') return { status: 200, body: pastDay }
  return signedIn(path)
}

describe('StatsPage', () => {
  it('is a tab in the navigation', async () => {
    renderApp('/', (path) => backend(path))
    const user = userEvent.setup()
    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' })
    await user.click(within(nav).getByRole('link', { name: 'Stats' }))
    expect(await screen.findByRole('heading', { name: 'Stats' })).toBeInTheDocument()
  })

  it('shows the current month with the status of each day and the score', async () => {
    renderApp('/stats', (path) => backend(path))

    expect(await screen.findByRole('heading', { name: 'Dezember 2026' })).toBeInTheDocument()
    const calendar = screen.getByRole('region', { name: 'Kalender' })
    expect(within(calendar).getByRole('button', { name: 'Sonntag, 20. Dezember, alle Aufgaben geschafft' })).toBeInTheDocument()
    expect(within(calendar).getByRole('button', { name: 'Samstag, 19. Dezember, teilweise geschafft' })).toBeInTheDocument()
    expect(within(calendar).getByRole('button', { name: 'Freitag, 18. Dezember, nichts geschafft' })).toBeInTheDocument()
    expect(within(calendar).getByRole('button', { name: 'Montag, 21. Dezember, heute' })).toBeInTheDocument()
    // Future days cannot be opened
    expect(within(calendar).queryByRole('button', { name: /22\. Dezember/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nächster Monat' })).toBeDisabled()

    expect(screen.getByRole('img', { name: 'Score 10 von 100, Im Aufbau. Stand: Tag 22' })).toBeInTheDocument()
  })

  it('goes back to the month of registration and stops there', async () => {
    renderApp('/stats', (path) => backend(path))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Vorheriger Monat' }))
    expect(screen.getByRole('heading', { name: 'November 2026' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vorheriger Monat' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Sonntag, 29. November, alle Aufgaben geschafft' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Heute' }))
    expect(screen.getByRole('heading', { name: 'Dezember 2026' })).toBeInTheDocument()
  })

  it('opens a day from the calendar', async () => {
    renderApp('/stats', (path) => backend(path))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Samstag, 19. Dezember, teilweise geschafft' }))
    expect(await screen.findByRole('heading', { name: 'TAG 21' })).toBeInTheDocument()
    expect(screen.getByText('2 von 5 Aufgaben erledigt')).toBeInTheDocument()
  })

  describe('score', () => {
    async function renderScore(total: number, score?: number) {
      renderApp('/stats', (path) => backend(path, { total, done: total, partial: 0, missed: 0, score }))
      return within(await screen.findByRole('region', { name: 'Dein Habit-Score' }))
    }

    it.each([
      [45, 'Im Aufbau'],
      [65, 'Auf Kurs'],
      [88, 'Im Flow'],
    ])('shows %i with its wording', async (score, level) => {
      const region = await renderScore(10, score)
      expect(region.getByRole('img', { name: `Score ${score} von 100, ${level}. Stand: Tag 10` })).toBeInTheDocument()
      expect(region.getByText(level.toUpperCase())).toBeInTheDocument()
    })

    it('says that no day counts yet on the first day', async () => {
      const region = await renderScore(0, 0)
      expect(region.getByText('Noch kein Tag gezählt')).toBeInTheDocument()
    })

    it('stays hidden while an older backend sends no score', async () => {
      renderApp('/stats', (path) => backend(path, { total: 1, done: 1, partial: 0, missed: 0 }))
      expect(await screen.findByRole('region', { name: 'Kalender' })).toBeInTheDocument()
      expect(screen.queryByRole('region', { name: 'Dein Habit-Score' })).not.toBeInTheDocument()
    })

    it('explains the score on demand', async () => {
      const region = await renderScore(10, 50)
      const user = userEvent.setup()
      const toggle = region.getByRole('button', { name: 'Wie wird der Score berechnet?' })
      expect(toggle).toHaveAttribute('aria-expanded', 'false')
      expect(region.queryByRole('note')).not.toBeInTheDocument()

      await user.click(toggle)
      expect(toggle).toHaveAttribute('aria-expanded', 'true')
      expect(region.getByRole('note')).toHaveTextContent('Jede erledigte Aufgabe bringt 20 Punkte')

      await user.click(toggle)
      expect(region.queryByRole('note')).not.toBeInTheDocument()
    })
  })

  describe('weight', () => {
    async function renderWeights(weights?: { dayNumber: number; weightKg: number }[]) {
      const { fetchMock } = renderApp('/stats', (path) =>
        path === '/api/entries/history' ? { status: 200, body: { ...history, weights } } : backend(path),
      )
      await screen.findByRole('region', { name: 'Dein Habit-Score' })
      const toggle = screen.queryByRole('button', { name: /^Gewicht/ })
      if (toggle) await userEvent.click(toggle)
      return { fetchMock }
    }
    const card = () => within(screen.getByRole('region', { name: 'Gewicht' }))

    it('shows the course, start and current weight (12c)', async () => {
      await renderWeights(history.weights)
      expect(card().getByText('−0,3 kg')).toBeInTheDocument()
      expect(card().getByRole('button', { name: 'Gewicht: 0,3 kg verloren seit Tag 1' })).toBeInTheDocument()
      expect(card().getByRole('img', { name: 'Gewichtsverlauf von 84,6 kg an Tag 1 auf 84,3 kg an Tag 3' })).toBeInTheDocument()
      expect(card().getByText('84,6 kg')).toBeInTheDocument()
      expect(card().getByText('Aktuell · Tag 3')).toBeInTheDocument()
      expect(card().getByText('84,3 kg')).toBeInTheDocument()
    })

    it('takes the weights from the calendar request', async () => {
      const { fetchMock } = await renderWeights(history.weights)
      const paths = fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/api/entries'))
      expect(paths).toHaveLength(1)
      expect(paths[0]).toContain('/api/entries/history')
    })

    it('shows a gain', async () => {
      await renderWeights([
        { dayNumber: 1, weightKg: 70 },
        { dayNumber: 8, weightKg: 71.2 },
      ])
      expect(card().getByText('+1,2 kg')).toBeInTheDocument()
      expect(card().getByRole('button', { name: 'Gewicht: 1,2 kg zugenommen seit Tag 1' })).toBeInTheDocument()
    })

    it('compares with the first entry when Day 1 has none', async () => {
      await renderWeights([
        { dayNumber: 3, weightKg: 84 },
        { dayNumber: 5, weightKg: 82.8 },
      ])
      expect(card().getByRole('button', { name: 'Gewicht: 1,2 kg verloren seit Tag 3' })).toBeInTheDocument()
      expect(card().getByText('Tag 3')).toBeInTheDocument()
      expect(card().getByRole('img', { name: 'Gewichtsverlauf von 84,0 kg an Tag 3 auf 82,8 kg an Tag 5' })).toBeInTheDocument()
    })

    it('shows no difference for a single entry', async () => {
      await renderWeights([{ dayNumber: 1, weightKg: 84.6 }])
      expect(card().getByText('Ab dem zweiten Eintrag siehst du deine Veränderung.')).toBeInTheDocument()
      expect(card().getByRole('img', { name: 'Gewicht 84,6 kg an Tag 1' })).toBeInTheDocument()
      expect(card().getByText('Aktuell · Tag 1')).toBeInTheDocument()
      expect(card().getByRole('button', { name: 'Gewicht: 84,6 kg an Tag 1' })).toBeInTheDocument()
      expect(card().queryByText(/verloren|zugenommen|−|\+/)).not.toBeInTheDocument()
    })

    it.each([
      ['no weight entry', []],
      ['data of an older version without weights', undefined],
    ])('is hidden with %s', async (_name, weights) => {
      await renderWeights(weights)
      expect(screen.queryByRole('region', { name: 'Gewicht' })).not.toBeInTheDocument()
    })
  })

  describe('categories', () => {
    const own = { key: 'h1', name: 'Bankdrücken', unit: 'kg', own: true }
    const categories = [
      { key: 'reading', name: 'Lesen', unit: 'Seiten', own: false, values: [{ dayNumber: 1, value: 1200 }, { dayNumber: 4, value: 50 }] },
      { key: 'sport', name: 'Sport', unit: 'Minuten', own: false, values: [{ dayNumber: 2, value: 45 }] },
      { key: 'h2', name: 'Laufen', unit: 'km', own: true, values: [{ dayNumber: 2, value: 5.1 }, { dayNumber: 3, value: 5.2 }] },
      { ...own, values: [{ dayNumber: 2, value: 60 }, { dayNumber: 9, value: 62.5 }] },
    ]

    async function renderCategories(body: object) {
      renderApp('/stats', (path) => (path === '/api/entries/history' ? { status: 200, body: { ...history, ...body } } : backend(path)))
      await screen.findByRole('region', { name: 'Dein Habit-Score' })
    }

    it('shows the totals in the order of the wireframe, all closed', async () => {
      await renderCategories({ categories, photoCount: 2 })
      const buttons = within(screen.getByRole('region', { name: 'Kategorien' })).getAllByRole('button')
      expect(buttons.map((button) => button.textContent)).toEqual([
        'Gewicht0,3 kg verloren seit Tag 1',
        'Lesen1.250 Seiten seit Tag 1',
        'Tagesfoto2 Fotos seit Tag 1',
        'Sport45 Min. seit Tag 1',
        'Laufen10,3 km seit Tag 1',
        'Bankdrücken+2,5 kg seit Tag 2',
      ])
      expect(screen.queryByRole('img', { name: /von Tag 1 bis/ })).not.toBeInTheDocument()
    })

    it('opens and closes the chart of one category', async () => {
      await renderCategories({ categories })
      const button = screen.getByRole('button', { name: /^Lesen/ })
      await userEvent.click(button)
      expect(button).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByRole('img', { name: 'Lesen: 1.250 Seiten von Tag 1 bis Tag 23' })).toBeInTheDocument()
      expect(screen.queryByRole('img', { name: /^Sport:/ })).not.toBeInTheDocument()
      await userEvent.click(button)
      expect(screen.queryByRole('img', { name: /^Lesen:/ })).not.toBeInTheDocument()
    })

    it('shows the course of an own habit in kg', async () => {
      await renderCategories({ categories })
      await userEvent.click(screen.getByRole('button', { name: /^Bankdrücken/ }))
      expect(screen.getByRole('img', { name: 'Bankdrücken: Verlauf von 60,0 kg an Tag 2 auf 62,5 kg an Tag 9' })).toBeInTheDocument()
    })

    it('has no heading without any entry', async () => {
      await renderCategories({ weights: [], categories: [], photoCount: 0 })
      expect(screen.queryByText('Kategorien')).not.toBeInTheDocument()
    })
  })
})
