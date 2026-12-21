import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { anonymous, renderApp, testUser } from './test/render-app'

afterEach(() => {
  vi.unstubAllGlobals()
})

const session = { status: 200, body: { accessToken: 'token-1', user: testUser } }

describe('routing', () => {
  it('sends signed-out users to the login page', async () => {
    renderApp('/', (path) => anonymous(path))
    expect(await screen.findByRole('heading', { name: 'Willkommen zurück' })).toBeInTheDocument()
  })

  it('restores the session from the refresh cookie', async () => {
    renderApp('/', (path) => (path === '/api/auth/refresh' ? session : undefined))
    expect(await screen.findByRole('heading', { name: 'Hallo kai_90' })).toBeInTheDocument()
  })
})

describe('login', () => {
  it('signs in and shows the start page', async () => {
    const { fetchMock } = renderApp('/login', (path) => anonymous(path) ?? (path === '/api/auth/login' ? session : undefined))
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('E-Mail'), 'kai@example.com')
    await user.type(screen.getByLabelText('Passwort'), 'secret123')
    await user.click(screen.getByRole('button', { name: 'Anmelden' }))

    expect(await screen.findByRole('heading', { name: 'Hallo kai_90' })).toBeInTheDocument()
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
    const { fetchMock } = renderApp('/register', (path) =>
      anonymous(path) ?? (path === '/api/auth/register' ? { ...session, status: 201 } : undefined),
    )
    await fillForm(userEvent.setup())

    expect(await screen.findByRole('heading', { name: 'Hallo kai_90' })).toBeInTheDocument()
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
    expect(await screen.findByRole('heading', { name: 'Willkommen zurück' })).toBeInTheDocument()
  })
})

describe('logout', () => {
  it('signs out and returns to the login page', async () => {
    renderApp('/', (path) => {
      if (path === '/api/auth/refresh') return session
      if (path === '/api/auth/logout') return { status: 204 }
      return undefined
    })
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Abmelden' }))
    expect(await screen.findByRole('heading', { name: 'Willkommen zurück' })).toBeInTheDocument()
  })
})
