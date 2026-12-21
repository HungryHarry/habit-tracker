import { useAuth } from '../auth/auth-context'

/** Account tab; profile picture, password and deletion follow (F9). */
export function AccountPage() {
  const { user, logout } = useAuth()
  return (
    <main className="flex flex-col gap-4 px-6 pt-7">
      <h1 className="text-3xl font-bold tracking-tight">Account</h1>
      <p className="text-muted">
        Angemeldet als <span className="font-semibold text-ink">{user?.username}</span>
      </p>
      <button type="button" onClick={() => void logout()} className="h-12 self-start rounded-xl border border-line bg-white px-5 font-semibold">
        Abmelden
      </button>
    </main>
  )
}
