import { createContext, useContext } from 'react'
import type { RegisterInput, User } from '../lib/api'

export type AuthState =
  | { status: 'loading'; user: null }
  | { status: 'authenticated'; user: User }
  | { status: 'anonymous'; user: null }
  /** The server could not be reached; the session may still be valid. */
  | { status: 'offline'; user: null }

export type AuthContextValue = AuthState & {
  login: (email: string, password: string) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => Promise<void>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  deleteAccount: (password: string) => Promise<void>
  /** Uploads (file) or removes (null) the profile picture. */
  setAvatar: (file: Blob | null) => Promise<void>
  /** Shows the look at once and saves it for the account; goes back when that fails. */
  setDarkMode: (darkMode: boolean) => Promise<void>
  /** Tries to restore the session again (after 'offline'). */
  retry: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
