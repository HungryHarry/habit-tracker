import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/auth-context'
import { authErrorMessage } from '../auth/error-messages'
import { FormError } from '../components/AuthLayout'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Sheet } from '../components/Sheet'
import { TextField } from '../components/TextField'

type Dialog = 'password' | 'delete' | null

/** Account tab (wireframe 8): profile, password, sign-out and deletion. */
export function AccountPage() {
  const { user, logout } = useAuth()
  const [dialog, setDialog] = useState<Dialog>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (!user) return null

  return (
    <main className="px-5 pt-7">
      <h1 className="mx-1 text-3xl font-bold tracking-tight">Account</h1>

      {notice && (
        <p role="status" className="mt-4 rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-3 text-sm text-ink">
          {notice}
        </p>
      )}

      <section aria-label="Profil" className="mt-5 flex flex-col gap-3.5 rounded-2xl border border-line bg-white p-4">
        <div className="flex items-center gap-4">
          <span className="flex size-20 shrink-0 items-center justify-center rounded-full bg-line text-2xl font-semibold text-zinc-700" aria-hidden="true">
            {user.username.charAt(0).toUpperCase()}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-lg font-semibold">@{user.username}</span>
            <span className="truncate text-sm text-muted">{user.email}</span>
          </div>
        </div>
        <button type="button" disabled className="h-11 rounded-xl border border-zinc-300 bg-white text-[15px] font-semibold text-ink disabled:opacity-50">
          Profilbild hochladen
        </button>
        <span className="text-[13px] leading-[18px] text-muted">
          Der Upload kommt mit dem Foto-Speicher. Dein Profilbild sehen andere bei der Suche nach deinem Nutzernamen.
        </span>
      </section>

      <h2 className="mx-1 mt-6 mb-2.5 text-sm font-semibold text-muted">Einstellungen</h2>
      <div className="flex flex-col rounded-2xl border border-line bg-white px-4">
        <button
          type="button"
          onClick={() => {
            setNotice(null)
            setDialog('password')
          }}
          className="flex h-14 items-center border-b border-zinc-100 text-left text-[15px] font-medium"
        >
          <span className="grow">Passwort ändern</span>
          <Chevron />
        </button>
        <button type="button" onClick={() => void logout()} className="flex h-14 items-center text-left text-[15px] font-medium">
          <span className="grow">Abmelden</span>
          <Chevron />
        </button>
      </div>

      <h2 className="mx-1 mt-6 mb-2.5 text-sm font-semibold text-muted">Gefahrenzone</h2>
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
        <p className="text-sm text-muted">Löscht deinen Account mit allen Einträgen, Fotos und Freundschaften endgültig.</p>
        <button
          type="button"
          onClick={() => setDialog('delete')}
          className="h-11 rounded-xl border border-red-300 bg-white text-[15px] font-semibold text-danger"
        >
          Account löschen
        </button>
      </div>

      {dialog === 'password' && (
        <ChangePasswordSheet
          onClose={() => setDialog(null)}
          onDone={() => {
            setDialog(null)
            setNotice('Dein Passwort wurde geändert. Andere Geräte wurden abgemeldet.')
          }}
        />
      )}
      {dialog === 'delete' && <DeleteAccountDialog onCancel={() => setDialog(null)} />}
    </main>
  )
}

function Chevron() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-zinc-400">
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}

function ChangePasswordSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { changePassword } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const current = String(form.get('currentPassword'))
    const next = String(form.get('newPassword'))
    if (next !== String(form.get('repeatPassword'))) {
      setError('Die neuen Passwörter stimmen nicht überein.')
      return
    }
    setPending(true)
    setError(null)
    try {
      await changePassword(current, next)
      onDone()
    } catch (err) {
      setError(authErrorMessage(err))
      setPending(false)
    }
  }

  return (
    <Sheet title="Passwort ändern" onClose={onClose}>
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5">
        <FormError message={error} />
        <TextField label="Aktuelles Passwort" name="currentPassword" type="password" autoComplete="current-password" placeholder="••••••••" required />
        <TextField label="Neues Passwort" name="newPassword" type="password" autoComplete="new-password" placeholder="Mindestens 8 Zeichen" required minLength={8} maxLength={128} />
        <TextField label="Neues Passwort wiederholen" name="repeatPassword" type="password" autoComplete="new-password" placeholder="Mindestens 8 Zeichen" required minLength={8} maxLength={128} />
        <button type="submit" disabled={pending} className="mt-2 h-13 rounded-[14px] bg-accent text-base font-semibold text-white hover:bg-accent-hover disabled:opacity-60">
          {pending ? 'Bitte warten …' : 'Passwort speichern'}
        </button>
      </form>
    </Sheet>
  )
}

function DeleteAccountDialog({ onCancel }: { onCancel: () => void }) {
  const { deleteAccount } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = String(new FormData(event.currentTarget).get('password'))
    setPending(true)
    setError(null)
    try {
      await deleteAccount(password)
    } catch (err) {
      setError(authErrorMessage(err))
      setPending(false)
    }
  }

  return (
    <ConfirmDialog
      title="Account wirklich löschen?"
      description="Alle Einträge, Fotos und Freundschaften werden endgültig gelöscht. Das lässt sich nicht rückgängig machen."
      onCancel={onCancel}
    >
      <form onSubmit={handleSubmit} className="mt-1 flex flex-col gap-3">
        <FormError message={error} />
        <TextField label="Zur Bestätigung Passwort eingeben" name="password" type="password" autoComplete="current-password" placeholder="••••••••" required />
        <button type="submit" disabled={pending} className="mt-2 h-12 rounded-xl bg-danger text-[15px] font-semibold text-white disabled:opacity-60">
          {pending ? 'Wird gelöscht …' : 'Endgültig löschen'}
        </button>
        <button type="button" onClick={onCancel} className="h-12 rounded-xl border border-zinc-300 bg-white text-[15px] font-semibold">
          Abbrechen
        </button>
      </form>
    </ConfirmDialog>
  )
}
