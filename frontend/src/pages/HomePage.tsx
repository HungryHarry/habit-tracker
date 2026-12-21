import { useAuth } from '../auth/auth-context'

/** Placeholder start page until the today list (F2) is built. */
export function HomePage() {
  const { user, logout } = useAuth()
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-7 pt-16 pb-10">
      <h1 className="text-3xl font-bold tracking-tight">Hallo {user?.username}</h1>
      <p className="text-muted">Du bist angemeldet. Deine Tagesliste folgt im nächsten Schritt.</p>
      <button
        type="button"
        onClick={() => void logout()}
        className="h-12 self-start rounded-xl border border-line bg-white px-5 font-semibold"
      >
        Abmelden
      </button>
    </main>
  )
}
