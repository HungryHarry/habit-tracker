import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyDay, renderApp, signedIn } from '../test/render-app'
import { formatDay, parseDecimal } from './format'

afterEach(() => {
  vi.unstubAllGlobals()
})

const partialDay = {
  date: '2026-12-21',
  dayNumber: 2,
  isToday: true,
  completedCount: 2,
  done: false,
  entry: { pagesRead: 12, hasPhoto: false, weightKg: 78.4, sport: null, mobilityMinutes: null, photoUrl: null },
}

function patchCalls(fetchMock: ReturnType<typeof vi.fn>) {
  return fetchMock.mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === 'PATCH')
    .map(([url, init]) => ({ url: String(url), body: JSON.parse(String((init as RequestInit).body)) }))
}

describe('TodayPage', () => {
  it('shows the date, the progress and the 5 tasks', async () => {
    renderApp('/', (path) => signedIn(path, partialDay))

    expect(await screen.findByText('2 von 5 erledigt')).toBeInTheDocument()
    expect(screen.getByText('Montag, 21. Dezember')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lesen: 12 Seiten, erledigt' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gewicht: 78,4 kg, erledigt' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sport: offen' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tagesfoto: offen' })).toBeInTheDocument()
  })

  it('saves sport with type and duration', async () => {
    const savedDay = { ...partialDay, completedCount: 3, entry: { ...partialDay.entry, sport: { type: 'Schwimmen', minutes: 35 } } }
    const { fetchMock } = renderApp('/', (path) =>
      path === '/api/entries/2026-12-21' ? { status: 200, body: savedDay } : signedIn(path, partialDay),
    )
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /^Sport/ }))
    const sheet = screen.getByRole('dialog', { name: 'Sport' })
    await user.click(within(sheet).getByRole('button', { name: 'Schwimmen' }))
    await user.click(within(sheet).getByRole('button', { name: '5 Minuten mehr' }))
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))

    expect(await screen.findByText('3 von 5 erledigt')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(patchCalls(fetchMock)).toEqual([
      { url: expect.stringContaining('/api/entries/2026-12-21'), body: { sport: { type: 'Schwimmen', minutes: 35 } } },
    ])
  })

  it('accepts a weight with a comma and validates it', async () => {
    const { fetchMock } = renderApp('/', (path) =>
      path === '/api/entries/2026-12-21' ? { status: 200, body: partialDay } : signedIn(path, emptyDay),
    )
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /^Gewicht/ }))
    const input = screen.getByLabelText('Gewicht in kg')
    await user.type(input, '7')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(screen.getByRole('alert')).toHaveTextContent('zwischen 20 und 400 kg')
    expect(patchCalls(fetchMock)).toHaveLength(0)

    await user.clear(input)
    await user.type(input, '78,4')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByText('2 von 5 erledigt')).toBeInTheDocument()
    expect(patchCalls(fetchMock)[0].body).toEqual({ weightKg: 78.4 })
  })

  describe('weight with an earlier entry (wireframe 4b)', () => {
    async function openWeight(day: unknown) {
      const { fetchMock } = renderApp('/', (path) =>
        path === '/api/entries/2026-12-21' ? { status: 200, body: partialDay } : signedIn(path, day),
      )
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: /^Gewicht/ }))
      return { fetchMock, user, input: screen.getByLabelText('Gewicht heute') }
    }
    const less = () => screen.getByRole('button', { name: '0,1 kg weniger' })
    const more = () => screen.getByRole('button', { name: '0,1 kg mehr' })
    const save = () => screen.getByRole('button', { name: 'Speichern' })

    it('starts with the last weight and changes it by 0.1 kg', async () => {
      const { fetchMock, user, input } = await openWeight({ ...emptyDay, previousWeightKg: 78 })
      expect(input).toHaveValue('78,0')
      // Only a suggestion until it is saved
      expect(screen.queryByRole('button', { name: 'Eintrag entfernen' })).not.toBeInTheDocument()

      await user.click(less())
      expect(input).toHaveValue('77,9')
      await user.click(more())
      await user.click(more())
      await user.click(more())
      expect(input).toHaveValue('78,2')
      expect(patchCalls(fetchMock)).toHaveLength(0)

      await user.click(save())
      expect(await screen.findByText('2 von 5 erledigt')).toBeInTheDocument()
      expect(patchCalls(fetchMock)[0].body).toEqual({ weightKg: 78.2 })
    })

    it("prefers today's weight", async () => {
      const { input } = await openWeight({ ...partialDay, previousWeightKg: 80 })
      expect(input).toHaveValue('78,4')
    })

    it('can still be typed and is validated', async () => {
      const { fetchMock, user, input } = await openWeight({ ...emptyDay, previousWeightKg: 78 })
      await user.clear(input)
      await user.click(save())
      expect(screen.getByRole('alert')).toHaveTextContent('zwischen 20 und 400 kg')
      await user.type(input, '75,25')
      await user.click(more())
      await user.click(save())
      expect(patchCalls(fetchMock).map((call) => call.body)).toEqual([{ weightKg: 75.35 }])
    })
  })

  describe('whole number fields', () => {
    it.each([
      { task: 'Lesen', label: 'Gelesene Seiten', error: 'Seitenzahl zwischen 1 und 2000', body: { pagesRead: 45 } },
      { task: 'Sport', label: 'Dauer', error: 'Dauer zwischen 1 und 1440 Minuten', body: { sport: { type: 'Laufen', minutes: 45 } } },
      { task: 'Stretching', label: 'Dauer', error: 'Dauer zwischen 1 und 1440 Minuten', body: { mobilityMinutes: 45 } },
    ])('$task can be cleared, but not saved empty or as 0', async ({ task, label, error, body }) => {
      const { fetchMock } = renderApp('/', (path) =>
        path === '/api/entries/2026-12-21' ? { status: 200, body: partialDay } : signedIn(path, emptyDay),
      )
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: new RegExp(`^${task}`) }))
      const input = screen.getByLabelText(label)
      const save = screen.getByRole('button', { name: 'Speichern' })

      await user.clear(input)
      expect(input).toHaveValue('')
      await user.click(save)
      expect(screen.getByRole('alert')).toHaveTextContent(error)

      await user.type(input, '0')
      await user.click(save)
      expect(screen.getByRole('alert')).toHaveTextContent(error)
      expect(patchCalls(fetchMock)).toHaveLength(0)

      await user.clear(input)
      await user.type(input, '45')
      await user.click(save)
      expect(await screen.findByText('2 von 5 erledigt')).toBeInTheDocument()
      expect(patchCalls(fetchMock).map((call) => call.body)).toEqual([body])
    })

    it('steps up from an empty field', async () => {
      renderApp('/', (path) => signedIn(path))
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: /^Stretching/ }))
      const input = screen.getByLabelText('Dauer')
      await user.clear(input)
      expect(screen.getByRole('button', { name: '5 Minuten weniger' })).toBeDisabled()
      await user.click(screen.getByRole('button', { name: '5 Minuten mehr' }))
      expect(input).toHaveValue('5')
    })
  })

  it('removes an entry', async () => {
    const { fetchMock } = renderApp('/', (path) =>
      path === '/api/entries/2026-12-21' ? { status: 200, body: emptyDay } : signedIn(path, partialDay),
    )
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /^Lesen/ }))
    await user.click(screen.getByRole('button', { name: 'Eintrag entfernen' }))

    expect(await screen.findByText('0 von 5 erledigt')).toBeInTheDocument()
    expect(patchCalls(fetchMock)[0].body).toEqual({ pagesRead: null })
  })

  it('explains the day lock after midnight and reloads the new day', async () => {
    let locked = false
    renderApp('/', (path) => {
      if (path === '/api/entries/2026-12-21') {
        locked = true
        return { status: 403, body: { code: 'DAY_LOCKED', message: 'x' } }
      }
      if (path === '/api/entries/today' && locked) return { status: 200, body: { ...emptyDay, date: '2026-12-22' } }
      return signedIn(path, partialDay)
    })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /^Stretching/ }))
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Dieser Tag ist schon abgeschlossen')
    expect(await screen.findByText('Dienstag, 22. Dezember')).toBeInTheDocument()
  })

  it('shows the done banner when all 5 tasks are done', async () => {
    const doneDay = {
      date: '2026-12-21',
      completedCount: 5,
      done: true,
      entry: { pagesRead: 12, hasPhoto: true, weightKg: 78.4, sport: { type: 'Laufen', minutes: 30 }, mobilityMinutes: 15 },
    }
    renderApp('/', (path) => signedIn(path, doneDay))
    expect(await screen.findByRole('heading', { name: 'Tag geschafft!' })).toBeInTheDocument()
    expect(screen.getByText('Laufen · 30 Min.')).toBeInTheDocument()
  })

  it('closes the sheet with Escape', async () => {
    renderApp('/', (path) => signedIn(path))
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /^Lesen/ }))
    expect(screen.getByRole('dialog', { name: 'Lesen' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('format helpers', () => {
  it('formats days in German and parses decimals with comma', () => {
    expect(formatDay('2026-12-21')).toBe('Montag, 21. Dezember')
    expect(parseDecimal('78,4')).toBe(78.4)
    expect(parseDecimal('78.45')).toBe(78.45)
    expect(parseDecimal('abc')).toBeNull()
  })
})

describe('navigation', () => {
  it('switches between the tabs', async () => {
    renderApp('/', (path) => signedIn(path))
    const user = userEvent.setup()
    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' })

    await user.click(within(nav).getByRole('link', { name: 'Freunde' }))
    expect(screen.getByRole('heading', { name: 'Freunde' })).toBeInTheDocument()
    await user.click(within(nav).getByRole('link', { name: 'Account' }))
    expect(screen.getByRole('heading', { name: 'Account' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Account' })).toHaveAttribute('aria-current', 'page')
  })
})
