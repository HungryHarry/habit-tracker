import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyDay, renderApp, signedIn } from '../test/render-app'
import type { Habit } from './habits-api'

afterEach(() => {
  vi.unstubAllGlobals()
})

const habit = (key: string, name: string, unit: string, selected = true, own = false): Habit => ({ key, name, unit, own, selected })
const builtIn = [
  habit('reading', 'Lesen', 'Seiten'),
  habit('photo', 'Tagesfoto', 'Foto'),
  habit('weight', 'Gewicht', 'kg'),
  habit('sport', 'Sport', 'Minuten'),
  habit('mobility', 'Stretching / Mobility', 'Minuten'),
]
const running = habit('run', 'Laufen', 'km', false, true)

function open(habits: Habit[], change?: (path: string, init: RequestInit) => { status: number; body?: unknown } | undefined) {
  const { fetchMock } = renderApp('/account/habits', (path, init) => {
    const answer = path.startsWith('/api/habits') && init.method ? change?.(path, init) : undefined
    if (answer) return answer
    return path === '/api/habits' ? { status: 200, body: { habits, maxOwn: 5 } } : signedIn(path)
  })
  const calls = (method: string) =>
    fetchMock.mock.calls
      .filter(([, init]) => (init as RequestInit | undefined)?.method === method)
      .filter(([url]) => String(url).includes('/api/habits'))
      .map(([url, init]) => ({ url: String(url), body: init?.body ? JSON.parse(String(init.body)) : undefined }))
  return { user: userEvent.setup(), calls }
}

const box = (name: string) => screen.getByRole('checkbox', { name })
const applyButton = () => screen.getByRole('button', { name: 'Auswahl übernehmen' })

describe('HabitsPage', () => {
  it('is reached from the account and starts without a change', async () => {
    renderApp('/account', (path) => (path === '/api/habits' ? { status: 200, body: { habits: builtIn, maxOwn: 5 } } : signedIn(path)))
    await userEvent.setup().click(await screen.findByRole('link', { name: 'Five Habits' }))

    expect(await screen.findByText('5 von 5 ausgewählt')).toBeInTheDocument()
    expect(box('Lesen')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText('Du hast noch nichts geändert')).toBeInTheDocument()
    expect(applyButton()).toBeDisabled()
  })

  it('needs exactly 5 habits', async () => {
    const { user } = open([...builtIn, running])
    await user.click(await screen.findByRole('checkbox', { name: 'Laufen' }))
    expect(screen.getByText('6 von 5 ausgewählt')).toBeInTheDocument()
    expect(screen.getByText('Wähle 5 Habits aus')).toBeInTheDocument()
    expect(applyButton()).toBeDisabled()
    await user.click(box('Gewicht'))
    expect(applyButton()).toBeEnabled()
  })

  it('warns about lost statistics before it applies the change', async () => {
    const after = [...builtIn.map((h) => ({ ...h, selected: h.key !== 'weight' })), { ...running, selected: true }]
    const { user, calls } = open([...builtIn, running], () => ({ status: 200, body: { habits: after, maxOwn: 5 } }))
    await user.click(await screen.findByRole('checkbox', { name: 'Laufen' }))
    await user.click(box('Gewicht'))
    await user.click(applyButton())

    const dialog = screen.getByRole('alertdialog', { name: 'Habits wirklich ändern?' })
    expect(within(dialog).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Gewicht'])
    expect(within(dialog).getByRole('button', { name: 'Abbrechen' })).toHaveFocus()
    expect(calls('PUT')).toHaveLength(0)

    await user.click(within(dialog).getByRole('button', { name: 'Ändern und Statistiken löschen' }))
    expect(await screen.findByText('Deine Habits wurden aktualisiert')).toBeInTheDocument()
    expect(calls('PUT')).toEqual([
      { url: '/api/habits/selection', body: { habits: ['reading', 'photo', 'sport', 'mobility', 'run'] } },
    ])
    expect(applyButton()).toBeDisabled()
  })

  it('does not list the daily photos as lost', async () => {
    const { user } = open([...builtIn, running])
    await user.click(await screen.findByRole('checkbox', { name: 'Laufen' }))
    await user.click(box('Tagesfoto'))
    await user.click(applyButton())
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent('Deine bisherigen Tagesfotos bleiben erhalten.')
    expect(within(dialog).queryByRole('listitem')).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Habits ändern' })).toBeInTheDocument()
  })

  it('creates a habit with a custom unit and ticks it when there is room', async () => {
    const water = habit('water', 'Wasser trinken', 'Gläser', false, true)
    const { user, calls } = open(builtIn, () => ({ status: 201, body: { habits: [...builtIn, water], maxOwn: 5 } }))
    await user.click(await screen.findByRole('checkbox', { name: 'Gewicht' }))
    await user.click(screen.getByRole('button', { name: /Habit ergänzen/ }))

    const save = screen.getByRole('button', { name: 'Habit speichern' })
    await user.type(screen.getByLabelText('Name'), 'Wasser trinken')
    await user.click(screen.getByRole('button', { name: 'Benutzerdefiniert' }))
    expect(save).toBeDisabled()
    await user.type(screen.getByLabelText('Eigene Einheit'), 'Gläser')
    await user.click(save)

    await waitFor(() => expect(box('Wasser trinken')).toHaveAttribute('aria-checked', 'true'))
    expect(calls('POST')).toEqual([{ url: '/api/habits', body: { name: 'Wasser trinken', unit: 'Gläser' } }])
    expect(applyButton()).toBeEnabled()
  })

  it('shows why a habit could not be created', async () => {
    const { user } = open(builtIn, () => ({ status: 409, body: { code: 'HABIT_EXISTS', message: 'x' } }))
    await user.click(await screen.findByRole('button', { name: /Habit ergänzen/ }))
    await user.type(screen.getByLabelText('Name'), 'Lesen')
    await user.click(screen.getByRole('button', { name: 'Habit speichern' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('gibt es schon')
  })

  it('stops at 5 own habits', async () => {
    const own = Array.from({ length: 5 }, (_, i) => habit(`o${i}`, `Eigenes ${i}`, 'km', false, true))
    open([...builtIn, ...own])
    expect(await screen.findByRole('button', { name: /Habit ergänzen/ })).toBeDisabled()
    expect(screen.getByText(/Du hast 5 eigene Habits/)).toBeInTheDocument()
  })

  it('deletes an own habit that is not in use', async () => {
    const { user, calls } = open([...builtIn, running], () => ({ status: 200, body: { habits: builtIn, maxOwn: 5 } }))
    await user.click(await screen.findByRole('button', { name: 'Optionen für Laufen' }))
    await user.click(screen.getByRole('button', { name: 'Habit löschen' }))
    expect(await screen.findByText('„Laufen“ wurde gelöscht')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Laufen' })).not.toBeInTheDocument()
    expect(calls('DELETE')).toEqual([{ url: '/api/habits/run', body: undefined }])
  })

  it('does not delete a habit in use', async () => {
    const { user } = open([...builtIn.slice(0, 4), { ...running, selected: true }])
    await user.click(await screen.findByRole('button', { name: 'Optionen für Laufen' }))
    expect(screen.getByRole('button', { name: 'Habit löschen' })).toBeDisabled()
    expect(screen.getByRole('note')).toHaveTextContent('gerade in deinen Five Habits')
  })
})

describe('own habits in the daily list', () => {
  const day = (value: number | null) => ({
    ...emptyDay,
    completedCount: value === null ? 0 : 1,
    habits: [{ key: 'run', name: 'Laufen', unit: 'km', own: true, done: value !== null, value, rule: { wholeNumber: false, max: 1_000_000 } }],
  })

  it('saves a decimal value and rejects an empty one', async () => {
    const { fetchMock } = renderApp('/', (path, init) =>
      init.method === 'PATCH' ? { status: 200, body: day(5.25) } : signedIn(path, day(null)),
    )
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Laufen: offen' }))
    expect(screen.queryByRole('button', { name: /Lesen/ })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Wert heute')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(screen.getByRole('alert')).toHaveTextContent('größer als 0')

    const input = screen.getByLabelText('Wert heute')
    await user.type(input, '4,25')
    await user.click(screen.getByRole('button', { name: '1 km mehr' }))
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByRole('button', { name: 'Laufen: 5,25 km, erledigt' })).toBeInTheDocument()
    const patch = fetchMock.mock.calls.find(([, init]) => (init as RequestInit | undefined)?.method === 'PATCH')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ habitValues: { run: 5.25 } })
  })

  it('shows a past habit as done after its values were deleted', async () => {
    const past = {
      ...emptyDay,
      date: '2026-12-20',
      isToday: false,
      completedCount: 1,
      habits: [{ key: 'weight', name: 'Gewicht', unit: 'kg', own: false, done: true, value: null, rule: null }],
    }
    renderApp('/day/2026-12-20', (path) => (path === '/api/entries/2026-12-20' ? { status: 200, body: past } : signedIn(path)))
    expect(await screen.findByText('erledigt')).toBeInTheDocument()
    expect(screen.queryByText('nicht erledigt')).not.toBeInTheDocument()
  })
})
