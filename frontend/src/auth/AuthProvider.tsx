import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authApi, refreshSession, setAccessToken, type RegisterInput, type Session } from '../lib/api'
import { AuthContext, type AuthState } from './auth-context'

/**
 * Waits between attempts to restore the session: in total about a minute,
 * which is how long the free backend needs to wake up or restart.
 */
const RESTORE_RETRY_DELAYS_MS = [1000, 2000, 3000, 5000, 8000, 10_000, 15_000, 15_000]

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Keeps the signed-in user. On start it restores the session from the refresh cookie. */
export function AuthProvider({
  children,
  retryDelaysMs = RESTORE_RETRY_DELAYS_MS,
}: {
  children: ReactNode
  retryDelaysMs?: number[]
}) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null })
  const [attempt, setAttempt] = useState(0)
  const queryClient = useQueryClient()

  useEffect(() => {
    let cancelled = false
    async function restore() {
      for (let i = 0; ; i++) {
        try {
          const session = await refreshSession()
          if (!cancelled) setState(session ? { status: 'authenticated', user: session.user } : { status: 'anonymous', user: null })
          return
        } catch {
          // Server unreachable or restarting: the cookie may still be valid, so do not sign out
          if (i >= retryDelaysMs.length) {
            if (!cancelled) setState({ status: 'offline', user: null })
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
  }, [attempt, retryDelaysMs])

  const retry = useCallback(() => {
    setState({ status: 'loading', user: null })
    setAttempt((n) => n + 1)
  }, [])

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

  const endSession = useCallback(() => {
    setAccessToken(null)
    // Never show cached data of this user to the next one
    queryClient.clear()
    setState({ status: 'anonymous', user: null })
  }, [queryClient])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      endSession()
    }
  }, [endSession])

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) =>
      startSession(await authApi.changePassword(currentPassword, newPassword)),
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

  const value = useMemo(
    () => ({ ...state, login, register, logout, changePassword, deleteAccount, setAvatar, retry }),
    [state, login, register, logout, changePassword, deleteAccount, setAvatar, retry],
  )
  return <AuthContext value={value}>{children}</AuthContext>
}
