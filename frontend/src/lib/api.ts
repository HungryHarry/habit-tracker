/**
 * Empty by default: the API is reached under the frontend's own domain
 * (Vercel rewrite in production, Vite proxy in development; ADR-10).
 */
const API_URL = import.meta.env.VITE_API_URL ?? ''

export type HealthResponse = {
  status: 'ok'
}

export type User = {
  id: string
  username: string
  email: string
  role: 'USER' | 'ADMIN'
  /** Short-lived signed link to the profile picture */
  avatarUrl: string | null
  darkMode: boolean
}

export type Session = {
  accessToken: string
  user: User
}

/** Error returned by the API, with the machine-readable `code` from the backend. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string | undefined

  constructor(status: number, code: string | undefined, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

/**
 * The access token lives only in memory (not in localStorage), so scripts
 * cannot read it from storage. The refresh token is an httpOnly cookie.
 */
let accessToken: string | null = null
let refreshInFlight: Promise<Session | null> | null = null

export function setAccessToken(token: string | null): void {
  accessToken = token
}

/**
 * While the session is being restored behind data from the last visit
 * (ADR-13), requests wait here instead of failing without an access token.
 */
let sessionGate: { promise: Promise<void>; open: () => void } | null = null

export function holdRequests(): void {
  if (sessionGate) return
  let open = () => {}
  const promise = new Promise<void>((resolve) => {
    open = resolve
  })
  sessionGate = { promise, open }
}

export function releaseRequests(): void {
  sessionGate?.open()
  sessionGate = null
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => ({}))) as { code?: string; message?: unknown }
  const message = typeof body.message === 'string' ? body.message : `Request failed (${response.status})`
  return new ApiError(response.status, body.code, message)
}

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  // FormData sets its own multipart content type with the boundary
  if (init.body !== undefined && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  return fetch(`${API_URL}${path}`, { ...init, headers, credentials: 'include' })
}

/**
 * Gets a new access token with the refresh cookie. Parallel calls share one
 * request, because each refresh token can only be used once.
 *
 * Resolves to null only when the session is really over (401/403). Server or
 * network errors (e.g. while the backend restarts during a deploy) throw, so
 * the caller can retry instead of signing the user out.
 */
export function refreshSession(): Promise<Session | null> {
  refreshInFlight ??= (async () => {
    try {
      const response = await send('/api/auth/refresh', { method: 'POST' })
      if (response.status === 401 || response.status === 403) {
        setAccessToken(null)
        return null
      }
      if (!response.ok) throw await toApiError(response)
      const session = (await response.json()) as Session
      setAccessToken(session.accessToken)
      return session
    } finally {
      refreshInFlight = null
    }
  })()
  return refreshInFlight
}

/**
 * JSON request to the API. Waits for a session that is being restored and
 * retries once with a fresh access token after a 401.
 */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  await sessionGate?.promise
  let response = await send(path, init)
  if (response.status === 401 && accessToken) {
    const session = await refreshSession()
    if (session) response = await send(path, init)
  }
  if (!response.ok) throw await toApiError(response)
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

/**
 * Calls the backend health endpoint. Also used to wake the free-tier
 * backend early (see ADR-5 in docs/ARCHITECTURE.md).
 */
export async function getHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_URL}/health`)
  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`)
  }
  return response.json() as Promise<HealthResponse>
}

/** Sends one image as multipart field `photo`. */
export function photoForm(file: Blob): FormData {
  const form = new FormData()
  form.append('photo', file, 'photo.jpg')
  return form
}

export type RegisterInput = {
  inviteCode: string
  username: string
  email: string
  password: string
}

export const authApi = {
  login: (email: string, password: string) =>
    apiRequest<Session>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (input: RegisterInput) =>
    apiRequest<Session>('/api/auth/register', { method: 'POST', body: JSON.stringify(input) }),
  logout: () => apiRequest<void>('/api/auth/logout', { method: 'POST' }),
  /** `pushEndpoint`: push address of this device; all other devices are signed out and get no more messages */
  changePassword: (currentPassword: string, newPassword: string, pushEndpoint?: string) =>
    apiRequest<Session>('/api/auth/password', { method: 'PUT', body: JSON.stringify({ currentPassword, newPassword, pushEndpoint }) }),
  deleteAccount: (password: string) =>
    apiRequest<void>('/api/auth/account', { method: 'DELETE', body: JSON.stringify({ password }) }),
  setDarkMode: (darkMode: boolean) =>
    apiRequest<{ darkMode: boolean }>('/api/auth/me', { method: 'PATCH', body: JSON.stringify({ darkMode }) }),
  setAvatar: (file: Blob) =>
    apiRequest<{ avatarUrl: string | null }>('/api/account/avatar', { method: 'PUT', body: photoForm(file) }),
  removeAvatar: () => apiRequest<{ avatarUrl: null }>('/api/account/avatar', { method: 'DELETE' }),
}
