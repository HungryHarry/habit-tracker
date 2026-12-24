import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp, signedIn } from '../test/render-app'

afterEach(() => {
  vi.unstubAllGlobals()
})

const overview = {
  friends: [
    { username: 'lena', avatarUrl: null, completedCount: 5, done: true },
    { username: 'tom', avatarUrl: null, completedCount: 3, done: false },
  ],
  incoming: [{ id: 'req-1', username: 'max', avatarUrl: null }],
}

const searchResponse = {
  exact: { username: 'nico', avatarUrl: null, relation: 'none' },
  similar: [
    { username: 'nicole', avatarUrl: null, relation: 'requested' },
    { username: 'dominico', avatarUrl: null, relation: 'friend' },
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
    expect(screen.getByText('Freunde sehen deine Aufgaben und Werte von heute. Fotos bleiben privat.')).toBeInTheDocument()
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

  describe('enlarging a profile picture', () => {
    const avatarUrl = 'https://storage.example/lena.jpg'
    const withPhoto = { ...overview, friends: [{ ...overview.friends[0], avatarUrl }, overview.friends[1]] }

    async function openPhoto() {
      renderApp('/friends', (path) => (path === '/api/friends' ? { status: 200, body: withPhoto } : signedIn(path)))
      const user = userEvent.setup()
      const button = await screen.findByRole('button', { name: 'Profilbild von @lena vergrößern' })
      await user.click(button)
      return { user, button, dialog: screen.getByRole('dialog', { name: 'Profilbild von @lena' }) }
    }

    it('shows the picture with the name', async () => {
      const { dialog } = await openPhoto()
      expect(dialog.querySelector('img')).toHaveAttribute('src', avatarUrl)
      expect(within(dialog).getByText('@lena')).toBeInTheDocument()
      expect(within(dialog).getByRole('button', { name: 'Profilbild schließen' })).toHaveFocus()
    })

    it('closes with the button, Escape or a tap beside the picture', async () => {
      const { user, button } = await openPhoto()
      await user.click(screen.getByRole('button', { name: 'Profilbild schließen' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(button).toHaveFocus()

      await user.click(button)
      await user.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

      await user.click(button)
      await user.click(screen.getByTestId('backdrop'))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('is not offered without a picture', async () => {
      await openPhoto()
      expect(screen.queryByRole('button', { name: 'Profilbild von @tom vergrößern' })).not.toBeInTheDocument()
    })
  })

  it('asks first and then removes a friend', async () => {
    let removed = false
    const { fetchMock } = renderApp('/friends', (path, init) => {
      if (path === '/api/friends/tom' && init.method === 'DELETE') {
        removed = true
        return { status: 204 }
      }
      if (path === '/api/friends') {
        return { status: 200, body: removed ? { ...overview, friends: overview.friends.slice(0, 1) } : overview }
      }
      return signedIn(path)
    })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: '@tom als Freund entfernen' }))
    const dialog = screen.getByRole('alertdialog', { name: '@tom entfernen?' })
    expect(dialog).toHaveAccessibleDescription(/verschwindest auch aus der Freundesliste von @tom/)
    expect(within(dialog).getByRole('button', { name: 'Abbrechen' })).toHaveFocus()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)

    await user.click(within(dialog).getByRole('button', { name: 'Freund entfernen' }))
    expect(await screen.findByText('@tom wurde entfernt')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.queryByText('@tom')).not.toBeInTheDocument()
    expect(screen.getByText('@lena')).toBeInTheDocument()
  })

  it('keeps the friend when cancelled', async () => {
    const { fetchMock } = renderApp('/friends', (path) => (path === '/api/friends' ? { status: 200, body: overview } : signedIn(path)))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: '@tom als Freund entfernen' }))
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByText('@tom')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)
  })

  it('stays open with a message when removing fails', async () => {
    renderApp('/friends', (path) => {
      if (path === '/api/friends/tom') return { status: 500 }
      return path === '/api/friends' ? { status: 200, body: overview } : signedIn(path)
    })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: '@tom als Freund entfernen' }))
    await user.click(screen.getByRole('button', { name: 'Freund entfernen' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Das hat nicht geklappt')
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })

  it('treats a friendship the other person already ended as removed', async () => {
    renderApp('/friends', (path) => {
      if (path === '/api/friends/tom') return { status: 404, body: { code: 'NOT_FRIENDS' } }
      return path === '/api/friends' ? { status: 200, body: overview } : signedIn(path)
    })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: '@tom als Freund entfernen' }))
    await user.click(screen.getByRole('button', { name: 'Freund entfernen' }))

    expect(await screen.findByText('@tom wurde entfernt')).toBeInTheDocument()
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
