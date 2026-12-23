import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { anonymous, renderApp, signedIn, testUser } from './test/render-app'

afterEach(() => {
  vi.unstubAllGlobals()
})

const session = { status: 200, body: { accessToken: 'token-1', user: testUser } }

describe('routing', () => {
  it('sends signed-out users to the login page', async () => {
    renderApp('/', (path) => anonymous(path))
    expect(await screen.findByRole('heading', { name: 'Willkommen' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Five Habits' })).toBeInTheDocument()
  })

  it('restores the session from the refresh cookie', async () => {
    renderApp('/', (path) => signedIn(path))
    expect(await screen.findByRole('heading', { name: 'Heute – DAY 2' })).toBeInTheDocument()
  })
})

describe('backend restarting (deploy, cold start)', () => {
  it('keeps trying instead of signing out', async () => {
    let calls = 0
    renderApp('/', (path) => {
      if (path === '/api/auth/refresh' && ++calls <= 2) return { status: 502 }
      return signedIn(path)
    })
    expect(await screen.findByRole('heading', { name: 'Heute – DAY 2' })).toBeInTheDocument()
    expect(calls).toBe(3)
    expect(screen.queryByRole('heading', { name: 'Willkommen' })).not.toBeInTheDocument()
  })

  it('shows a retry screen, not the login page, when the server stays away', async () => {
    let up = false
    renderApp('/', (path) => (path === '/api/auth/refresh' && !up ? { status: 503 } : signedIn(path)))
    const user = userEvent.setup()

    expect(await screen.findByText(/Server ist gerade nicht erreichbar/)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Willkommen' })).not.toBeInTheDocument()

    up = true
    await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }))
    expect(await screen.findByRole('heading', { name: 'Heute – DAY 2' })).toBeInTheDocument()
  })

  it('still shows the login page when the session is really over', async () => {
    renderApp('/', (path) => (path === '/api/auth/refresh' ? { status: 401 } : undefined))
    expect(await screen.findByRole('heading', { name: 'Willkommen' })).toBeInTheDocument()
  })
})

describe('login', () => {
  it('signs in and shows the start page', async () => {
    let loggedIn = false
    const { fetchMock } = renderApp('/login', (path) => {
      if (path === '/api/auth/login') {
        loggedIn = true
        return session
      }
      return loggedIn ? signedIn(path) : anonymous(path)
    })
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('E-Mail'), 'kai@example.com')
    await user.type(screen.getByLabelText('Passwort'), 'secret123')
    await user.click(screen.getByRole('button', { name: 'Anmelden' }))

    expect(await screen.findByRole('heading', { name: 'Heute – DAY 2' })).toBeInTheDocument()
    const loginCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/api/auth/login'))
    expect(JSON.parse(String(loginCall?.[1]?.body))).toEqual({ email: 'kai@example.com', password: 'secret123' })
    expect(loginCall?.[1]?.credentials).toBe('include')
  })

  it('shows a German error for wrong credentials', async () => {
    renderApp('/login', (path) =>
      anonymous(path) ??
      (path === '/api/auth/login' ? { status: 401, body: { code: 'INVALID_CREDENTIALS', message: 'x' } } : undefined),
    )
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('E-Mail'), 'kai@example.com')
    await user.type(screen.getByLabelText('Passwort'), 'wrong-pass')
    await user.click(screen.getByRole('button', { name: 'Anmelden' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('E-Mail oder Passwort ist falsch.')
  })
})

describe('register', () => {
  async function fillForm(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByLabelText('Einladungscode'), 'k7q2-m9xp')
    await user.type(screen.getByLabelText('Nutzername'), 'kai_90')
    await user.type(screen.getByLabelText('E-Mail'), 'kai@example.com')
    await user.type(screen.getByLabelText('Passwort'), 'secret123')
    await user.click(screen.getByRole('button', { name: 'Registrieren' }))
  }

  it('creates the account and signs in', async () => {
    let registered = false
    const { fetchMock } = renderApp('/register', (path) => {
      if (path === '/api/auth/register') {
        registered = true
        return { ...session, status: 201 }
      }
      return registered ? signedIn(path) : anonymous(path)
    })
    await fillForm(userEvent.setup())

    expect(await screen.findByRole('heading', { name: 'Heute – DAY 2' })).toBeInTheDocument()
    const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/api/auth/register'))
    expect(JSON.parse(String(call?.[1]?.body))).toMatchObject({ inviteCode: 'k7q2-m9xp', username: 'kai_90' })
  })

  it('explains an invalid invite code', async () => {
    renderApp('/register', (path) =>
      anonymous(path) ??
      (path === '/api/auth/register' ? { status: 400, body: { code: 'INVALID_INVITE', message: 'x' } } : undefined),
    )
    await fillForm(userEvent.setup())

    expect(await screen.findByRole('alert')).toHaveTextContent('Einladungscode ist ungültig')
  })

  it('links back to the login page', async () => {
    renderApp('/register', (path) => anonymous(path))
    await userEvent.setup().click(await screen.findByRole('link', { name: 'Zurück zum Login' }))
    expect(await screen.findByRole('heading', { name: 'Willkommen' })).toBeInTheDocument()
  })
})

describe('logout', () => {
  it('signs out and returns to the login page', async () => {
    renderApp('/account', (path) => (path === '/api/auth/logout' ? { status: 204 } : signedIn(path)))
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Abmelden' }))
    expect(await screen.findByRole('heading', { name: 'Willkommen' })).toBeInTheDocument()
  })
})
