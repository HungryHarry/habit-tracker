import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import App from '../App'
import { AuthProvider } from '../auth/AuthProvider'
import { releaseRequests, setAccessToken } from '../lib/api'

type Answer = { status: number; body?: unknown } | undefined
type Handler = (path: string, init: RequestInit) => Answer | Promise<Answer>

export const testUser = { id: 'u1', username: 'kai_90', email: 'kai@example.com', role: 'USER', avatarUrl: null, darkMode: false }

/**
 * Renders the app at a path with a fake backend. Health and refresh have
 * defaults (refresh = not signed in); `handler` answers everything else.
 */
export function renderApp(path: string, handler: Handler = () => ({ status: 404 })) {
  setAccessToken(null)
  releaseRequests()
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost')
    const result =
      url.pathname === '/health'
        ? { status: 200, body: { status: 'ok' } }
        : (await handler(url.pathname, init)) ?? { status: 404 }
    return new Response(result.body === undefined ? null : JSON.stringify(result.body), {
      status: result.status,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  vi.stubGlobal('fetch', fetchMock)

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider retryDelaysMs={[10, 10]}>
          <App />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { fetchMock }
}

export const emptyDay = {
  date: '2026-12-21',
  dayNumber: 2,
  isToday: true,
  completedCount: 0,
  done: false,
  entry: { pagesRead: null, hasPhoto: false, weightKg: null, sport: null, mobilityMinutes: null, photoUrl: null },
}

/** Signed in, with `day` as today's entry. */
export function signedIn(path: string, day: unknown = emptyDay): { status: number; body?: unknown } | undefined {
  if (path === '/api/auth/refresh') return { status: 200, body: { accessToken: 'token-1', user: testUser } }
  if (path === '/api/entries/today') return { status: 200, body: day }
  return undefined
}

export function anonymous(path: string): { status: number } | undefined {
  return path === '/api/auth/refresh' ? { status: 401 } : undefined
}
