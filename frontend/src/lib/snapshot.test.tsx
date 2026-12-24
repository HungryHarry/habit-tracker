import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { refreshSession } from './api'
import { emptyDay, renderApp, signedIn, testUser } from '../test/render-app'

const KEY = 'habit-tracker:snapshot:v1'

const storedDay = {
  ...emptyDay,
  completedCount: 2,
  entry: { ...emptyDay.entry, pagesRead: 12, hasPhoto: true },
}
const storedHistory = {
  firstDay: '2026-12-20',
  today: '2026-12-21',
  days: [{ date: '2026-12-20', completedCount: 5 }],
  summary: { total: 1, done: 1, partial: 0, missed: 0 },
}

const store = (snapshot: unknown) => localStorage.setItem(KEY, JSON.stringify(snapshot))
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? 'null')

let wakeAfterTest = () => {}

/** A backend that is asleep: refresh gets no answer until `wake()`. */
function sleepingBackend(refresh: { status: number; body?: unknown } = signedIn('/api/auth/refresh')!) {
  let wake = () => {}
  const awake = new Promise<void>((resolve) => {
    wake = resolve
  })
  wakeAfterTest = wake
  return {
    wake: () => act(async () => wake()),
    answer: async (path: string, day: unknown = emptyDay) => {
      if (path !== '/api/auth/refresh') return signedIn(path, day)
      await awake
      return refresh
    },
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-21T12:00:00Z') })
})

afterEach(async () => {
  // Parallel refreshes share one request, so an unanswered one would block the next test
  await act(async () => {
    wakeAfterTest()
    await refreshSession().catch(() => null)
  })
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('start with data from the last visit', () => {
  it('shows it at once and updates it when the backend is awake', async () => {
    store({ user: testUser, today: storedDay })
    const backend = sleepingBackend()
    const { fetchMock } = renderApp('/', (path) => backend.answer(path, { ...storedDay, completedCount: 3 }))

    expect(screen.getByText('2 von 5 erledigt')).toBeInTheDocument()
    // Nothing but the refresh (and the wake-up call) is sent without a session
    expect(fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/entries'))).toEqual([])

    await backend.wake()
    expect(await screen.findByText('3 von 5 erledigt')).toBeInTheDocument()
  })

  it('starts an empty list with the next DAY number on a new day', () => {
    vi.setSystemTime(new Date('2026-12-22T23:30:00Z')) // already 23 December in Berlin
    store({ user: testUser, today: storedDay })
    const backend = sleepingBackend()
    renderApp('/', (path) => backend.answer(path))

    expect(screen.getByRole('heading', { name: 'Heute – TAG 4' })).toBeInTheDocument()
    expect(screen.getByText('Mittwoch, 23. Dezember')).toBeInTheDocument()
    expect(screen.getByText('0 von 5 erledigt')).toBeInTheDocument()
  })

  it('starts with the weight of the stored day on a new day', async () => {
    vi.setSystemTime(new Date('2026-12-22T12:00:00Z'))
    store({ user: testUser, today: { ...storedDay, previousWeightKg: 79, entry: { ...storedDay.entry, weightKg: 78.4 } } })
    const backend = sleepingBackend()
    renderApp('/', (path) => backend.answer(path))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Gewicht: offen' }))
    expect(screen.getByLabelText('Gewicht heute')).toHaveValue('78,4')
  })

  it('shows the calendar only on the day it was stored', () => {
    store({ user: testUser, history: storedHistory })
    const backend = sleepingBackend()
    renderApp('/stats', (path) => backend.answer(path))
    expect(screen.getByRole('heading', { name: 'Dezember 2026' })).toBeInTheDocument()
  })

  it('adds the weight to a calendar stored before the app knew weights', async () => {
    store({ user: testUser, history: storedHistory })
    const backend = sleepingBackend()
    const weights = [{ dayNumber: 1, weightKg: 84.6 }]
    renderApp('/stats', (path) =>
      path === '/api/entries/history' ? { status: 200, body: { ...storedHistory, weights } } : backend.answer(path),
    )
    expect(screen.getByRole('heading', { name: 'Dezember 2026' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Gewicht' })).not.toBeInTheDocument()

    await backend.wake()
    expect(await screen.findByRole('region', { name: 'Gewicht' })).toBeInTheDocument()
    await waitFor(() => expect(stored().history.weights).toEqual(weights))
  })

  it('does not show an older calendar', () => {
    vi.setSystemTime(new Date('2026-12-22T12:00:00Z'))
    store({ user: testUser, history: storedHistory })
    const backend = sleepingBackend()
    renderApp('/stats', (path) => backend.answer(path))
    expect(screen.getByText('Deine Stats werden geladen …')).toBeInTheDocument()
  })

  it('keeps a change made while the backend wakes up and sends it afterwards', async () => {
    store({ user: testUser, today: emptyDay })
    const backend = sleepingBackend()
    const saved = { ...emptyDay, completedCount: 1, entry: { ...emptyDay.entry, pagesRead: 10 } }
    const { fetchMock } = renderApp('/', (path, init) =>
      init.method === 'PATCH' ? { status: 200, body: saved } : backend.answer(path),
    )
    const patches = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'PATCH')
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Lesen: offen' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Speichern' }))
    expect(patches()).toHaveLength(0)

    await backend.wake()
    expect(await screen.findByText('1 von 5 erledigt')).toBeInTheDocument()
    expect(patches()).toHaveLength(1)
    expect(new Headers(patches()[0][1]?.headers).get('Authorization')).toBe('Bearer token-1')
  })

  it('does not claim that a stored photo is missing', async () => {
    store({ user: testUser, today: storedDay })
    const backend = sleepingBackend()
    renderApp('/', (path) => backend.answer(path))
    await userEvent.setup().click(screen.getByRole('button', { name: /^Tagesfoto/ }))
    expect(screen.getByText('Dein Foto wird geladen …')).toBeInTheDocument()
  })

  it('goes to the login page and deletes the data when the session is over', async () => {
    store({ user: testUser, today: storedDay })
    const backend = sleepingBackend({ status: 401 })
    renderApp('/', (path) => backend.answer(path))

    await backend.wake()
    expect(await screen.findByRole('heading', { name: 'Willkommen' })).toBeInTheDocument()
    expect(stored()).toBeNull()
  })

  it('replaces the data when the cookie belongs to another user', async () => {
    store({ user: { ...testUser, id: 'u2', username: 'other' }, today: storedDay })
    const backend = sleepingBackend()
    renderApp('/', (path) => backend.answer(path))

    await backend.wake()
    expect(await screen.findByText('0 von 5 erledigt')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Account von kai_90' })).toBeInTheDocument()
    await waitFor(() => expect(stored()).toMatchObject({ user: { id: 'u1' }, today: { completedCount: 0 } }))
  })

  it('offers a retry when the server stays away, which then works', async () => {
    store({ user: testUser, today: storedDay })
    let up = false
    renderApp('/', (path) => (path === '/api/auth/refresh' && !up ? { status: 503 } : signedIn(path, storedDay)))

    const button = await screen.findByRole('button', { name: 'Erneut versuchen' })
    expect(stored()).not.toBeNull()
    up = true
    await userEvent.setup().click(button)
    expect(await screen.findByText('2 von 5 erledigt')).toBeInTheDocument()
  })

  it('ignores broken data', async () => {
    localStorage.setItem(KEY, '{broken')
    renderApp('/', (path) => signedIn(path))
    expect(await screen.findByRole('heading', { name: 'Heute – TAG 2' })).toBeInTheDocument()
  })
})

describe('storing', () => {
  it('keeps user and list, but no tokens or signed links', async () => {
    const day = { ...storedDay, entry: { ...storedDay.entry, photoUrl: 'https://storage.example/day?sig=1' } }
    renderApp('/', (path) =>
      path === '/api/auth/refresh'
        ? { status: 200, body: { accessToken: 'token-1', user: { ...testUser, avatarUrl: 'https://storage.example/me?sig=2' } } }
        : signedIn(path, day),
    )
    await screen.findByText('2 von 5 erledigt')

    expect(stored()).toMatchObject({ user: { id: 'u1' }, today: { completedCount: 2 } })
    expect(localStorage.getItem(KEY)).not.toMatch(/sig=|token-1/)
  })

  it('deletes everything on sign-out', async () => {
    renderApp('/account', (path) => (path === '/api/auth/logout' ? { status: 204 } : signedIn(path)))
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Abmelden' }))
    await screen.findByRole('heading', { name: 'Willkommen' })
    expect(stored()).toBeNull()
  })

  it('forgets the entries after a tracker reset', async () => {
    store({ user: testUser, today: storedDay, history: storedHistory })
    const answer = { ...emptyDay, dayNumber: 1 }
    renderApp('/account', (path) => (path === '/api/entries/reset' ? { status: 204 } : signedIn(path, answer)))
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Habit-Tracker zurücksetzen' }))
    await user.click(screen.getByRole('button', { name: 'Bestätigen' }))

    expect(await screen.findByRole('heading', { name: 'Heute – TAG 1' })).toBeInTheDocument()
    await waitFor(() => expect(stored().today).toMatchObject({ dayNumber: 1, completedCount: 0 }))
    expect(stored().history).toBeUndefined()
  })
})
