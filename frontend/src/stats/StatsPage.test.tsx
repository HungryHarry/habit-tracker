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
  weights: [
    { dayNumber: 1, weightKg: 84.6 },
    { dayNumber: 2, weightKg: 84.2 },
    { dayNumber: 3, weightKg: 84.3 },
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

function backend(path: string, summary = history.summary) {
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

  it('shows the current month with the status of each day and the counters', async () => {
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

    const summary = screen.getByRole('region', { name: '9 % perfekte Tage' })
    expect(within(summary).getByText('2/22')).toBeInTheDocument()
    expect(within(summary).getByText('1/22')).toBeInTheDocument()
    expect(within(summary).getByText('19/22')).toBeInTheDocument()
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

  describe('status bar', () => {
    const PERFECT = 'Du liegst über dem Tipping Point. Weiter so!'
    const GOOD = 'Keep Pushing - Dein Körper wird dir danken!'
    const BELOW = 'Stay Strong - neue Gewohnheiten entstehen nicht von alleine!'

    async function renderSummary(done: number, partial: number, missed: number) {
      const summary = { total: done + partial + missed, done, partial, missed }
      renderApp('/stats', (path) => backend(path, summary))
      return within(await screen.findByRole('region', { name: /perfekte Tage$/ }))
    }

    it.each([
      ['perfect days above 80 % (12b)', [54, 4, 8], '82 % perfekte Tage', PERFECT],
      ['perfect and good days above 80 % (12c)', [2, 1, 0], '67 % perfekte Tage', GOOD],
      ['neither above 80 % (12d)', [3, 3, 4], '30 % perfekte Tage', BELOW],
      ['exactly 80 % perfect days, rest good', [4, 1, 0], '80 % perfekte Tage', GOOD],
      ['exactly 80 % perfect and good days', [2, 2, 1], '40 % perfekte Tage', BELOW],
    ] as const)('%s', async (_name, [done, partial, missed], title, message) => {
      const region = await renderSummary(done, partial, missed)
      const total = done + partial + missed
      expect(region.getByRole('heading', { name: title })).toBeInTheDocument()
      expect(region.getByText(`${total} Tage gesamt`)).toBeInTheDocument()
      expect(region.getByText(message)).toBeInTheDocument()

      const bar = region.getByRole('img', { name: `${done} von ${total} Tagen alles geschafft, ${partial} teilweise, ${missed} nichts` })
      expect(bar.children).toHaveLength([done, partial, missed].filter((n) => n > 0).length)
    })

    it('shows an empty bar on the first day', async () => {
      const region = await renderSummary(0, 0, 0)
      expect(region.getByRole('heading', { name: '0 % perfekte Tage' })).toBeInTheDocument()
      expect(region.getByText('0 Tage gesamt')).toBeInTheDocument()
      expect(region.getByText(BELOW)).toBeInTheDocument()
      expect(region.getAllByText('0/0')).toHaveLength(3)
      expect(region.getByRole('img', { name: '0 von 0 Tagen alles geschafft, 0 teilweise, 0 nichts' })).toBeEmptyDOMElement()
    })

    it('uses the singular for one day', async () => {
      const region = await renderSummary(1, 0, 0)
      expect(region.getByText('1 Tag gesamt')).toBeInTheDocument()
    })

    it('shows the explanation of the tipping point on demand', async () => {
      const region = await renderSummary(54, 4, 8)
      const user = userEvent.setup()
      const toggle = region.getByRole('button', { name: 'Was ist der Habit-Tipping Point?' })
      expect(toggle).toHaveAttribute('aria-expanded', 'false')
      expect(region.queryByRole('note')).not.toBeInTheDocument()

      await user.click(toggle)
      expect(toggle).toHaveAttribute('aria-expanded', 'true')
      expect(region.getByRole('note')).toHaveTextContent(
        'Ab rund 80 % guten Tagen wird aus einer Routine eine echte Gewohnheit. Achte darauf, mit deinen guten Tagen nicht unter diese Grenze zu fallen.',
      )

      await user.click(toggle)
      expect(region.queryByRole('note')).not.toBeInTheDocument()
    })
  })

  describe('weight', () => {
    async function renderWeights(weights?: { dayNumber: number; weightKg: number }[]) {
      const { fetchMock } = renderApp('/stats', (path) =>
        path === '/api/entries/history' ? { status: 200, body: { ...history, weights } } : backend(path),
      )
      await screen.findByRole('region', { name: /perfekte Tage$/ })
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
      await screen.findByRole('region', { name: /perfekte Tage$/ })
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
