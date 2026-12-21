import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp, signedIn, testUser } from '../test/render-app'

const admin = { ...testUser, role: 'ADMIN' }

function asAdmin(path: string) {
  if (path === '/api/auth/refresh') return { status: 200, body: { accessToken: 'token-1', user: admin } }
  return signedIn(path)
}

const invite = (code: string) => ({
  status: 201,
  body: { code, status: 'open', usedBy: null, expiresAt: '2027-01-04T18:00:00.000Z', createdAt: '2026-12-21T18:00:00.000Z' },
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('InvitePage', () => {
  it('shows the invite entry in the account settings only for admins', async () => {
    renderApp('/account', asAdmin)
    const link = await screen.findByRole('link', { name: /Einladungscode/ })
    expect(link).toHaveAttribute('href', '/account/invite')
    expect(within(link).getByText('Nur Admin')).toBeInTheDocument()
  })

  it('hides the invite entry for normal users', async () => {
    renderApp('/account', (path) => signedIn(path))
    await screen.findByRole('button', { name: 'Passwort ändern' })
    expect(screen.queryByRole('link', { name: /Einladungscode/ })).not.toBeInTheDocument()
  })

  it('sends normal users back to the account page', async () => {
    renderApp('/account/invite', (path) => signedIn(path))
    expect(await screen.findByRole('heading', { name: 'Account' })).toBeInTheDocument()
  })

  it('generates a code, copies it and can create a new one', async () => {
    const codes = ['K7Q2-M9XP', 'AB3D-EF4G']
    const { fetchMock } = renderApp('/account/invite', (path) =>
      path === '/api/invites' ? invite(codes.shift()!) : asAdmin(path),
    )
    const user = userEvent.setup()

    expect(await screen.findByText('Noch kein Code erstellt.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Einladungscode generieren' }))

    const field = await screen.findByLabelText('Dein Code')
    expect(field).toHaveValue('K7Q2-M9XP')
    expect(field).toHaveAttribute('readonly')

    await user.click(screen.getByRole('button', { name: 'Kopieren' }))
    expect(await navigator.clipboard.readText()).toBe('K7Q2-M9XP')
    expect(screen.getByRole('button', { name: 'Kopiert' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Neuen Code generieren' }))
    expect(await screen.findByDisplayValue('AB3D-EF4G')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Kopieren' })).toBeInTheDocument()

    const posts = fetchMock.mock.calls.filter(([url, init]) => String(url).endsWith('/api/invites') && (init as RequestInit).method === 'POST')
    expect(posts).toHaveLength(2)
  })

  it('shows an error when the code cannot be created', async () => {
    renderApp('/account/invite', (path) => (path === '/api/invites' ? { status: 500 } : asAdmin(path)))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Einladungscode generieren' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('nicht erreichbar')
    expect(screen.queryByLabelText('Dein Code')).not.toBeInTheDocument()
  })

  it('keeps the account tab active on the invite page', async () => {
    renderApp('/account/invite', asAdmin)
    await screen.findByRole('heading', { name: 'Einladungscode' })
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' })
    expect(within(nav).getByRole('link', { name: 'Account' })).toHaveAttribute('aria-current', 'page')
  })
})
