import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { authErrorMessage } from '../auth/error-messages'
import { FormError } from '../components/AuthLayout'
import { invitesApi } from './invites-api'

const COPIED_MS = 2000

/** Admin page (wireframe "Einladungscode"): create an invite code and copy it. */
export function InvitePage() {
  const { user } = useAuth()
  const [code, setCode] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copied])

  if (!user) return null
  if (user.role !== 'ADMIN') return <Navigate to="/account" replace />

  async function generate() {
    setPending(true)
    setError(null)
    try {
      const invite = await invitesApi.create()
      setCode(invite.code)
      setCopied(false)
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setPending(false)
    }
  }

  async function copy() {
    if (!code) return
    setError(null)
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
    } catch {
      // Clipboard can be blocked (e.g. older browsers): select the code so it can be copied by hand
      inputRef.current?.select()
      setError('Kopieren hat nicht geklappt. Der Code ist markiert, du kannst ihn selbst kopieren.')
    }
  }

  return (
    <main className="px-5 pt-6">
      <Link to="/account" aria-label="Zurück zum Account" className="-ml-1.5 flex size-11 items-center justify-center text-ink">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </Link>
      <div className="mx-1 mt-3 flex items-center justify-between gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Einladungscode</h1>
        <AdminBadge />
      </div>
      <p className="mx-1 mt-2 text-base text-muted">
        Erstelle einen Code und schick ihn einem Freund, damit er sich registrieren kann.
      </p>

      <section aria-label="Einladungscode erstellen" className="mt-6 flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
        {code ? (
          <>
            <label htmlFor="invite-code" className="text-sm font-medium">
              Dein Code
            </label>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                id="invite-code"
                type="text"
                readOnly
                value={code}
                onFocus={(event) => event.target.select()}
                className="h-12 min-w-0 grow rounded-xl border border-zinc-300 bg-ground px-3.5 text-base font-semibold tracking-wider"
              />
              <button
                type="button"
                onClick={() => void copy()}
                className="flex h-12 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[15px] font-semibold text-white hover:bg-accent-hover"
              >
                <CopyIcon />
                {copied ? 'Kopiert' : 'Kopieren'}
              </button>
            </div>
            <p className="sr-only" role="status">
              {copied ? 'Code kopiert' : ''}
            </p>
            <FormError message={error} />
            <button
              type="button"
              disabled={pending}
              onClick={() => void generate()}
              className="h-11 rounded-xl border border-zinc-300 bg-white text-[15px] font-semibold disabled:opacity-60"
            >
              Neuen Code generieren
            </button>
          </>
        ) : (
          <>
            <span className="text-sm text-muted">Noch kein Code erstellt.</span>
            <FormError message={error} />
            <button
              type="button"
              disabled={pending}
              onClick={() => void generate()}
              className="h-12 rounded-xl bg-accent text-[15px] font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
            >
              Einladungscode generieren
            </button>
          </>
        )}
      </section>
    </main>
  )
}

export function AdminBadge() {
  return (
    <span className="shrink-0 rounded-[10px] bg-accent-soft px-2 text-xs leading-5 font-semibold text-accent-hover">Nur Admin</span>
  )
}

function CopyIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M15 9V5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v8A1.5 1.5 0 0 0 5.5 15H9" />
    </svg>
  )
}
