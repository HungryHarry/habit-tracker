import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { anonymous, renderApp, signedIn, testUser } from '../test/render-app'
import { applyTheme } from './theme'

afterEach(() => {
  vi.unstubAllGlobals()
})

const theme = () => document.documentElement.dataset.theme
const darkSession = { status: 200, body: { accessToken: 'token-1', user: { ...testUser, darkMode: true } } }

describe('dark mode', () => {
  it('is saved for the account and shown at once', async () => {
    let answer: (result: { status: number; body?: unknown }) => void = () => {}
    const { fetchMock } = renderApp('/account', (path) =>
      path === '/api/auth/me' ? new Promise((resolve) => (answer = resolve)) : signedIn(path),
    )
    const toggle = await screen.findByRole('switch', { name: 'Dark Mode' })
    expect(toggle).not.toBeChecked()

    await userEvent.setup().click(toggle)
    expect(toggle).toBeChecked()
    expect(theme()).toBe('dark')

    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/api/auth/me'))).toBe(true))
    const [, init] = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/api/auth/me'))!
    expect(init?.method).toBe('PATCH')
    expect(JSON.parse(String(init?.body))).toEqual({ darkMode: true })
    answer({ status: 200, body: { darkMode: true } })
    expect(toggle).toBeChecked()
  })

  it('goes back and says why when saving fails', async () => {
    renderApp('/account', (path) => (path === '/api/auth/me' ? { status: 500 } : signedIn(path)))
    const toggle = await screen.findByRole('switch', { name: 'Dark Mode' })
    await userEvent.setup().click(toggle)

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(toggle).not.toBeChecked()
    expect(theme()).toBe('light')
  })

  it('comes from the account on a new device', async () => {
    renderApp('/account', (path) => (path === '/api/auth/refresh' ? darkSession : signedIn(path)))
    expect(await screen.findByRole('switch', { name: 'Dark Mode' })).toBeChecked()
    expect(theme()).toBe('dark')
  })

  it('stays after signing out, so the login page does not flash', async () => {
    renderApp('/account', (path) => {
      if (path === '/api/auth/refresh') return darkSession
      if (path === '/api/auth/logout') return { status: 204 }
      return signedIn(path)
    })
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Abmelden' }))
    expect(await screen.findByRole('img', { name: 'Vanarun' })).toHaveAttribute('src', '/logo-dark.svg')
    expect(theme()).toBe('dark')
  })

  it('uses the light logo in light mode', async () => {
    renderApp('/login', (path) => anonymous(path))
    expect(await screen.findByRole('img', { name: 'Vanarun' })).toHaveAttribute('src', '/logo.svg')
  })

  it('colors the status bar and is remembered on the device', () => {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.append(meta)
    applyTheme(true)
    expect(meta.content).toBe('#121214')
    // Read by the inline script in index.html
    expect(localStorage.getItem('habit-tracker:theme')).toBe('dark')
    applyTheme(false)
    expect(meta.content).toBe('#fafaf9')
    meta.remove()
  })
})
