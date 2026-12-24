import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp, signedIn } from '../test/render-app'

afterEach(() => {
  vi.unstubAllGlobals()
})

const builtIn = (key: string, done: boolean) => ({ key, name: key, unit: '', own: false, done, value: null, rule: null })

const tom = {
  username: 'tom',
  avatarUrl: null,
  date: '2026-12-21',
  completedCount: 3,
  done: false,
  habits: [
    builtIn('photo', true),
    builtIn('weight', true),
    builtIn('sport', false),
    builtIn('mobility', false),
    { key: 'own-1', name: 'Joggen', unit: 'km', own: true, done: true, value: 5.5, rule: { wholeNumber: false, max: 1000000 } },
  ],
  entry: { pagesRead: null, hasPhoto: true, weightKg: 81.6, sport: null, mobilityMinutes: null },
}

const overview = { friends: [{ username: 'tom', avatarUrl: null, completedCount: 3, done: false }], incoming: [] }

const row = (title: string) => within(screen.getByText(title).closest('li')!)

describe('FriendDayPage', () => {
  it('opens from the list and shows habits with values, but no photo', async () => {
    renderApp('/friends', (path) => {
      if (path === '/api/friends') return { status: 200, body: overview }
      if (path === '/api/friends/tom') return { status: 200, body: tom }
      return signedIn(path)
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('link', { name: /@tom/ }))

    expect(await screen.findByRole('heading', { name: '3 von 5 erledigt' })).toBeInTheDocument()
    expect(screen.getByText('2 Aufgaben sind noch offen')).toBeInTheDocument()
    expect(screen.getByText('Heute, 21. Dezember')).toBeInTheDocument()
    expect(row('Gewicht').getByText('81,6 kg')).toBeInTheDocument()
    expect(row('Joggen').getByText('5,5 km')).toBeInTheDocument()
    expect(row('Sport').getByText('Noch offen')).toBeInTheDocument()
    expect(row('Tagesfoto').getByText('Hochgeladen')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryByRole('button')).not.toBeInTheDocument()
    expect(document.querySelector('main img')).toBeNull()
    expect(screen.getByRole('link', { name: 'Freunde', current: 'page' })).toBeInTheDocument()

    await user.click(within(screen.getByRole('main')).getByRole('link', { name: 'Freunde' }))
    expect(await screen.findByRole('heading', { name: 'Freunde' })).toBeInTheDocument()
  })

  it('celebrates a finished day', async () => {
    const done = { ...tom, completedCount: 5, done: true, habits: tom.habits.map((habit) => ({ ...habit, done: true })) }
    renderApp('/friends/tom', (path) => (path === '/api/friends/tom' ? { status: 200, body: done } : signedIn(path)))
    expect(await screen.findByRole('heading', { name: 'Tag geschafft!' })).toBeInTheDocument()
    expect(screen.getByText('Alle 5 Aufgaben erledigt')).toBeInTheDocument()
  })

  it('explains when the friendship has ended', async () => {
    renderApp('/friends/tom', (path) =>
      path === '/api/friends/tom' ? { status: 404, body: { code: 'NOT_FRIENDS', message: 'You are not friends' } } : signedIn(path),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('Ihr seid nicht befreundet.')
  })
})
