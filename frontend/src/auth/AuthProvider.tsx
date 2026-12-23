import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { authApi, holdRequests, refreshSession, releaseRequests, setAccessToken, type RegisterInput, type Session } from '../lib/api'
import { clearSnapshot, restoreSnapshot, saveUser, snapshotUserId, watchQueries } from '../lib/snapshot'
import { currentSubscription, unsubscribe } from '../notifications/push-device'
import { applyTheme } from '../theme/theme'
import { AuthContext, type AuthState } from './auth-context'

/**
 * Waits between attempts to restore the session: in total about a minute,
 * which is how long the free backend needs to wake up or restart.
 */
const RESTORE_RETRY_DELAYS_MS = [1000, 2000, 3000, 5000, 8000, 10_000, 15_000, 15_000]

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * State while the session is being restored. With data from the last visit the
 * app opens at once and requests wait for the session (ADR-13); otherwise it
 * shows the loading screen.
 */
function restoringState(queryClient: QueryClient): AuthState {
  const user = restoreSnapshot(queryClient)
  if (!user) return { status: 'loading', user: null }
  // Before the first render: pages send their requests before effects of this provider run
  holdRequests()
  return { status: 'authenticated', user }
}

/** Keeps the signed-in user. On start it restores the session from the refresh cookie. */
export function AuthProvider({
  children,
  retryDelaysMs = RESTORE_RETRY_DELAYS_MS,
}: {
  children: ReactNode
  retryDelaysMs?: number[]
}) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<AuthState>(() => restoringState(queryClient))
  const [attempt, setAttempt] = useState(0)

  const endSession = useCallback(() => {
    setAccessToken(null)
    clearSnapshot()
    // Push messages name habits and friends, so they end with the session
    void unsubscribe()
    // Never show cached data of this user to the next one
    queryClient.clear()
    setState({ status: 'anonymous', user: null })
  }, [queryClient])

  useEffect(() => watchQueries(queryClient), [queryClient])

  useEffect(() => {
    if (state.user) saveUser(state.user)
  }, [state.user])

  // Unknown without a user, and in a snapshot from before dark mode existed: keep what the device remembers
  const darkMode = state.user?.darkMode
  useLayoutEffect(() => {
    if (darkMode !== undefined) applyTheme(darkMode)
  }, [darkMode])

  useEffect(() => {
    let cancelled = false
    async function restore() {
      for (let i = 0; ; i++) {
        try {
          const session = await refreshSession()
          if (cancelled) return
          if (session) {
            const shown = snapshotUserId()
            saveUser(session.user)
            // The cookie belongs to someone else than the data on screen
            if (shown && shown !== session.user.id) void queryClient.resetQueries()
            setState({ status: 'authenticated', user: session.user })
          } else {
            endSession()
          }
          releaseRequests()
          return
        } catch {
          // Server unreachable or restarting: the cookie may still be valid, so do not sign out
          if (i >= retryDelaysMs.length) {
            if (cancelled) return
            setState({ status: 'offline', user: null })
            releaseRequests()
            return
          }
          await wait(retryDelaysMs[i])
          if (cancelled) return
        }
      }
    }
    void restore()
    return () => {
      cancelled = true
    }
  }, [attempt, retryDelaysMs, endSession, queryClient])

  const retry = useCallback(() => {
    setState(restoringState(queryClient))
    setAttempt((n) => n + 1)
  }, [queryClient])

  const startSession = useCallback((session: Session) => {
    setAccessToken(session.accessToken)
    setState({ status: 'authenticated', user: session.user })
  }, [])

  const login = useCallback(
    async (email: string, password: string) => startSession(await authApi.login(email, password)),
    [startSession],
  )

  const register = useCallback(
    async (input: RegisterInput) => startSession(await authApi.register(input)),
    [startSession],
  )

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      endSession()
    }
  }, [endSession])

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) =>
      startSession(await authApi.changePassword(currentPassword, newPassword, (await currentSubscription().catch(() => null))?.endpoint)),
    [startSession],
  )

  const deleteAccount = useCallback(
    async (password: string) => {
      await authApi.deleteAccount(password)
      endSession()
    },
    [endSession],
  )

  const setAvatar = useCallback(async (file: Blob | null) => {
    const { avatarUrl } = file ? await authApi.setAvatar(file) : await authApi.removeAvatar()
    setState((current) => (current.user ? { ...current, user: { ...current.user, avatarUrl } } : current))
  }, [])

  const lastDarkModeChange = useRef(0)
  const setDarkMode = useCallback(async (darkMode: boolean) => {
    const show = (value: boolean) =>
      setState((current) => (current.user ? { ...current, user: { ...current.user, darkMode: value } } : current))
    const change = ++lastDarkModeChange.current
    show(darkMode)
    try {
      await authApi.setDarkMode(darkMode)
      // Again, because a session restored in the meantime still had the old value
      if (change === lastDarkModeChange.current) show(darkMode)
    } catch (error) {
      if (change !== lastDarkModeChange.current) return
      show(!darkMode)
      throw error
    }
  }, [])

  const value = useMemo(
    () => ({ ...state, login, register, logout, changePassword, deleteAccount, setAvatar, setDarkMode, retry }),
    [state, login, register, logout, changePassword, deleteAccount, setAvatar, setDarkMode, retry],
  )
  return <AuthContext value={value}>{children}</AuthContext>
}
