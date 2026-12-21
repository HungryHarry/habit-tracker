import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp, signedIn } from '../test/render-app'

afterEach(() => {
  vi.unstubAllGlobals()
})

const overview = {
  friends: [
    { username: 'lena', avatarKey: null, completedCount: 5, done: true },
    { username: 'tom', avatarKey: null, completedCount: 3, done: false },
  ],
  incoming: [{ id: 'req-1', username: 'max', avatarKey: null }],
}

const searchResponse = {
  exact: { username: 'nico', avatarKey: null, relation: 'none' },
  similar: [
    { username: 'nicole', avatarKey: null, relation: 'requested' },
    { username: 'dominico', avatarKey: null, relation: 'friend' },
  ],
}

describe('FriendsPage', () => {
  it('shows requests and only the count of finished tasks', async () => {
    renderApp('/friends', (path) => (path === '/api/friends' ? { status: 200, body: overview } : signedIn(path)))

    const today = await screen.findByRole('region', { name: 'Heute' })
    const lena = within(today).getByText('@lena').closest('li')!
    expect(within(lena).getByText('geschafft')).toBeInTheDocument()
    expect(within(today).getByText('3/5')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Anfragen (1)' })).toBeInTheDocument()
    expect(screen.getByText(/Werte und Fotos bleiben privat/)).toBeInTheDocument()
  })

  it('accepts a request', async () => {
    let accepted = false
    const { fetchMock } = renderApp('/friends', (path) => {
      if (path === '/api/friends/requests/req-1/accept') {
        accepted = true
        return { status: 204 }
      }
      if (path === '/api/friends') {
        return { status: 200, body: accepted ? { ...overview, incoming: [] } : overview }
      }
      return signedIn(path)
    })

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Anfrage von max annehmen' }))

    expect(await screen.findByRole('region', { name: 'Heute' })).toBeInTheDocument()
    await vi.waitFor(() => expect(screen.queryByRole('heading', { name: /Anfragen/ })).not.toBeInTheDocument())
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/api/friends/requests/req-1/accept'))).toBe(true)
  })

  it('needs at least 3 characters before searching', async () => {
    const { fetchMock } = renderApp('/friends', (path) => (path === '/api/friends' ? { status: 200, body: overview } : signedIn(path)))
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Freund hinzufügen'), 'ni')
    await user.click(screen.getByRole('button', { name: 'Suchen' }))

    expect(screen.getByText('Bitte gib mindestens 3 Zeichen ein.')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/api/users/search'))).toBe(false)
  })

  it('shows the exact match on top, similar names below, and sends a request', async () => {
    let requested = false
    const { fetchMock } = renderApp('/friends', (path, init) => {
      if (path === '/api/users/search') {
        const exact = { ...searchResponse.exact, relation: requested ? 'requested' : 'none' }
        return { status: 200, body: { ...searchResponse, exact } }
      }
      if (path === '/api/friends/requests' && init.method === 'POST') {
        requested = true
        return { status: 201, body: { relation: 'requested' } }
      }
      if (path === '/api/friends') return { status: 200, body: overview }
      return signedIn(path)
    })
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Freund hinzufügen'), 'Nico')
    await user.click(screen.getByRole('button', { name: 'Suchen' }))

    expect(await screen.findByText('Genauer Treffer')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Ergebnisse für „nico“' })).toBeInTheDocument()
    const searchUrl = fetchMock.mock.calls.map(([url]) => String(url)).find((url) => url.includes('/api/users/search'))
    expect(searchUrl).toContain('q=nico')

    expect(screen.getByRole('button', { name: 'Angefragt' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Befreundet' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Anfragen: @nico' }))
    const requestCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/api/friends/requests'))
    expect(JSON.parse(String(requestCall?.[1]?.body))).toEqual({ username: 'nico' })
    expect(await screen.findAllByRole('button', { name: 'Angefragt' })).toHaveLength(2)
  })

  it('says when nobody was found and goes back with Abbrechen', async () => {
    renderApp('/friends', (path) => {
      if (path === '/api/users/search') return { status: 200, body: { exact: null, similar: [] } }
      if (path === '/api/friends') return { status: 200, body: overview }
      return signedIn(path)
    })
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Freund hinzufügen'), 'xyz')
    await user.click(screen.getByRole('button', { name: 'Suchen' }))
    expect(await screen.findByText(/Niemand gefunden/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(await screen.findByRole('region', { name: 'Heute' })).toBeInTheDocument()
    expect(screen.getByLabelText('Freund hinzufügen')).toHaveValue('')
  })
})
