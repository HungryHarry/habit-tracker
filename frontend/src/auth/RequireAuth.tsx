import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useAuth } from './auth-context'

/** Shows its children only to signed-in users; others go to the login page. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const auth = useAuth()
  const location = useLocation()
  if (auth.status === 'loading') return <FullScreenStatus text="Einen Moment …" />
  if (auth.status === 'offline') return <Offline onRetry={auth.retry} />
  if (auth.status === 'anonymous') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

/** Only for signed-out users (login, register); signed-in users go to the start page. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const auth = useAuth()
  if (auth.status === 'loading') return <FullScreenStatus text="Einen Moment …" />
  if (auth.status === 'offline') return <Offline onRetry={auth.retry} />
  if (auth.status === 'authenticated') return <Navigate to="/" replace />
  return children
}

function FullScreenStatus({ text }: { text: string }) {
  return (
    <p role="status" className="flex min-h-screen items-center justify-center text-muted">
      {text}
    </p>
  )
}

/** The server did not answer for about a minute; the session is kept. */
function Offline({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 px-8 text-center">
      <p className="text-muted">Der Server ist gerade nicht erreichbar. Du bist weiter angemeldet.</p>
      <button type="button" onClick={onRetry} className="h-12 rounded-xl bg-accent px-6 text-[15px] font-semibold text-white hover:bg-accent-hover">
        Erneut versuchen
      </button>
    </div>
  )
}
