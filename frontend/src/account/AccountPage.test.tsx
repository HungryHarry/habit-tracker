import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyDay, renderApp, signedIn, testUser } from '../test/render-app'

afterEach(() => {
  vi.unstubAllGlobals()
})

function bodyOf(fetchMock: ReturnType<typeof vi.fn>, suffix: string) {
  const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith(suffix))
  return call ? JSON.parse(String((call[1] as RequestInit).body)) : undefined
}

describe('AccountPage', () => {
  it('shows username and email', async () => {
    renderApp('/account', (path) => signedIn(path))
    const profile = await screen.findByRole('region', { name: 'Profil' })
    expect(within(profile).getByText('@kai_90')).toBeInTheDocument()
    expect(within(profile).getByText('kai@example.com')).toBeInTheDocument()
  })

  it('changes the password', async () => {
    const { fetchMock } = renderApp('/account', (path) =>
      path === '/api/auth/password'
        ? { status: 200, body: { accessToken: 'token-2', user: testUser } }
        : signedIn(path),
    )
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Passwort ändern' }))
    const sheet = screen.getByRole('dialog', { name: 'Passwort ändern' })
    await user.type(within(sheet).getByLabelText('Aktuelles Passwort'), 'secret123')
    await user.type(within(sheet).getByLabelText('Neues Passwort'), 'new-secret-1')
    await user.type(within(sheet).getByLabelText('Neues Passwort wiederholen'), 'new-secret-1')
    await user.click(within(sheet).getByRole('button', { name: 'Passwort speichern' }))

    expect(await screen.findByText(/Dein Passwort wurde geändert/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(bodyOf(fetchMock, '/api/auth/password')).toEqual({ currentPassword: 'secret123', newPassword: 'new-secret-1' })
  })

  it('checks that the new passwords match', async () => {
    const { fetchMock } = renderApp('/account', (path) => signedIn(path))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Passwort ändern' }))
    await user.type(screen.getByLabelText('Aktuelles Passwort'), 'secret123')
    await user.type(screen.getByLabelText('Neues Passwort'), 'new-secret-1')
    await user.type(screen.getByLabelText('Neues Passwort wiederholen'), 'new-secret-2')
    await user.click(screen.getByRole('button', { name: 'Passwort speichern' }))

    expect(screen.getByRole('alert')).toHaveTextContent('stimmen nicht überein')
    expect(bodyOf(fetchMock, '/api/auth/password')).toBeUndefined()
  })

  it('shows a wrong current password', async () => {
    renderApp('/account', (path) =>
      path === '/api/auth/password' ? { status: 403, body: { code: 'WRONG_PASSWORD', message: 'x' } } : signedIn(path),
    )
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Passwort ändern' }))
    await user.type(screen.getByLabelText('Aktuelles Passwort'), 'wrong-pass')
    await user.type(screen.getByLabelText('Neues Passwort'), 'new-secret-1')
    await user.type(screen.getByLabelText('Neues Passwort wiederholen'), 'new-secret-1')
    await user.click(screen.getByRole('button', { name: 'Passwort speichern' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Das Passwort ist falsch.')
  })

  it('deletes the account after confirming the password', async () => {
    const { fetchMock } = renderApp('/account', (path) => (path === '/api/auth/account' ? { status: 204 } : signedIn(path)))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Account löschen' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Account wirklich löschen?' })
    await user.type(within(dialog).getByLabelText('Zur Bestätigung Passwort eingeben'), 'secret123')
    await user.click(within(dialog).getByRole('button', { name: 'Endgültig löschen' }))

    expect(await screen.findByRole('heading', { name: 'Willkommen' })).toBeInTheDocument()
    const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/api/auth/account'))
    expect((call?.[1] as RequestInit | undefined)?.method).toBe('DELETE')
    expect(bodyOf(fetchMock, '/api/auth/account')).toEqual({ password: 'secret123' })
  })

  it('keeps the account when deletion is cancelled', async () => {
    const { fetchMock } = renderApp('/account', (path) => signedIn(path))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Account löschen' }))
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/api/auth/account'))).toBe(false)
  })

  it('resets the tracker after confirming and opens today', async () => {
    let reset = false
    const { fetchMock } = renderApp('/account', (path, init) => {
      if (path === '/api/entries/reset' && init.method === 'POST') {
        reset = true
        return { status: 204 }
      }
      return signedIn(path, reset ? { ...emptyDay, dayNumber: 1 } : emptyDay)
    })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Habit-Tracker zurücksetzen' }))
    const dialog = screen.getByRole('alertdialog', { name: /Manchmal braucht es einen Neuanfang/ })
    await user.click(within(dialog).getByRole('button', { name: 'Bestätigen' }))

    expect(await screen.findByText('DAY 1')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/api/entries/reset'))
    expect((call?.[1] as RequestInit | undefined)?.method).toBe('POST')
  })

  it('keeps everything when the reset is cancelled', async () => {
    const { fetchMock } = renderApp('/account', (path) => signedIn(path))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Habit-Tracker zurücksetzen' }))
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Account' })).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/api/entries/reset'))).toBe(false)
  })

  it('stays in the dialog when the reset fails', async () => {
    renderApp('/account', (path) => (path === '/api/entries/reset' ? { status: 500 } : signedIn(path)))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Habit-Tracker zurücksetzen' }))
    await user.click(screen.getByRole('button', { name: 'Bestätigen' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('nicht erreichbar')
    expect(screen.getByRole('button', { name: 'Bestätigen' })).toBeEnabled()
  })

  it('uploads a profile picture', async () => {
    const avatarUrl = 'https://storage.test/users/u1/avatar/a.jpg?sig'
    const { fetchMock } = renderApp('/account', (path, init) =>
      path === '/api/account/avatar' && init.method === 'PUT' ? { status: 200, body: { avatarUrl } } : signedIn(path),
    )
    const profile = await screen.findByRole('region', { name: 'Profil' })
    expect(within(profile).getByRole('button', { name: 'Profilbild hochladen' })).toBeEnabled()

    fireEvent.change(within(profile).getByTestId('gallery-input'), {
      target: { files: [new File(['jpeg'], 'me.jpg', { type: 'image/jpeg' })] },
    })

    expect(await within(profile).findByRole('button', { name: 'Profilbild ändern' })).toBeInTheDocument()
    expect(profile.querySelector('img')).toHaveAttribute('src', avatarUrl)
    const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/api/account/avatar'))
    expect((call?.[1] as RequestInit | undefined)?.body).toBeInstanceOf(FormData)
  })

  it('removes the profile picture', async () => {
    const withAvatar = { ...testUser, avatarUrl: 'https://storage.test/a.jpg' }
    renderApp('/account', (path, init) => {
      if (path === '/api/auth/refresh') return { status: 200, body: { accessToken: 't', user: withAvatar } }
      if (path === '/api/account/avatar' && init.method === 'DELETE') return { status: 200, body: { avatarUrl: null } }
      return signedIn(path)
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Profilbild entfernen' }))
    expect(await screen.findByRole('button', { name: 'Profilbild hochladen' })).toBeInTheDocument()
  })
})
