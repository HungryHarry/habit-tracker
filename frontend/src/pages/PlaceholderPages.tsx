import { useAuth } from '../auth/auth-context'

/** Friends tab, built in the next step (F6, F7). */
export function FriendsPage() {
  return (
    <main className="px-6 pt-7">
      <h1 className="text-3xl font-bold tracking-tight">Freunde</h1>
      <p className="mt-3 text-muted">Hier siehst du bald, wie weit deine Freunde heute sind.</p>
    </main>
  )
}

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
