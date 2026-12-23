import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { authErrorMessage } from '../auth/error-messages'
import { FormError } from '../components/AuthLayout'
import { Avatar } from '../components/Avatar'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Sheet } from '../components/Sheet'
import { SwitchTrack } from '../components/SwitchTrack'
import { TextField } from '../components/TextField'
import { AdminBadge } from '../invites/InvitePage'
import { clearSnapshotEntries } from '../lib/snapshot'
import { checkImageFile, prepareImage } from '../photos/prepare-image'
import { PhotoPicker } from '../photos/PhotoPicker'
import { inkWipe } from '../theme/ink-wipe'
import { ENTRIES_QUERY_KEY, entriesApi } from '../today/entries-api'

type Dialog = 'password' | 'reset' | 'delete' | null

/** Account tab (wireframes 8 and 11): profile, password, sign-out, tracker reset and deletion. */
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

      <ProfileCard />

      <h2 className="mx-1 mt-6 mb-2.5 text-sm font-semibold text-muted">Einstellungen</h2>
      <div className="flex flex-col rounded-2xl border border-line bg-card px-4">
        <button
          type="button"
          onClick={() => {
            setNotice(null)
            setDialog('password')
          }}
          className={ROW}
        >
          <RowIcon>
            <rect x="5" y="11" width="14" height="9" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </RowIcon>
          <span className="grow">Passwort ändern</span>
          <Chevron />
        </button>
        <Link to="/account/habits" className={ROW}>
          <RowIcon>
            <path d="M9 6h11M9 12h11M9 18h11" />
            <path d="M3.5 6l1.2 1.2L7 5" />
            <path d="M3.5 12l1.2 1.2L7 11" />
            <path d="M3.5 18l1.2 1.2L7 17" />
          </RowIcon>
          <span className="grow">Five Habits</span>
          <Chevron />
        </Link>
        <Link to="/account/notifications" className={ROW}>
          <RowIcon>
            <path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7z" />
            <path d="M10 20.5a2.3 2.3 0 0 0 4 0" />
          </RowIcon>
          <span className="grow">Benachrichtigungen</span>
          <Chevron />
        </Link>
        {user.role === 'ADMIN' && (
          <Link to="/account/invite" className={ROW}>
            <RowIcon>
              <circle cx="9" cy="8" r="3.2" />
              <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
              <path d="M18 8v6M15 11h6" />
            </RowIcon>
            <span className="grow">Einladungscode</span>
            <AdminBadge />
            <Chevron />
          </Link>
        )}
        <DarkModeSwitch />
        <button type="button" onClick={() => void logout()} className="flex h-14 items-center gap-3 text-left text-[15px] font-medium">
          <RowIcon>
            <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
            <path d="M10 16l-4-4 4-4" />
            <path d="M6 12h10" />
          </RowIcon>
          <span className="grow">Abmelden</span>
        </button>
      </div>

      <h2 className="mx-1 mt-6 mb-2.5 text-sm font-semibold text-muted">Gefahrenzone</h2>
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4">
        <p className="text-sm text-muted">Einen neuen Streak starten</p>
        <button
          type="button"
          onClick={() => setDialog('reset')}
          className="h-12 rounded-xl bg-accent text-[15px] font-semibold text-white hover:bg-accent-hover"
        >
          Habit-Tracker zurücksetzen
        </button>
        <p className="text-sm text-muted">Löscht deinen Account mit allen Einträgen, Fotos und Freundschaften endgültig.</p>
        <button
          type="button"
          onClick={() => setDialog('delete')}
          className="h-11 rounded-xl border border-danger-line bg-card text-[15px] font-semibold text-danger-ink"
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
      {dialog === 'reset' && <ResetTrackerDialog onCancel={() => setDialog(null)} />}
      {dialog === 'delete' && <DeleteAccountDialog onCancel={() => setDialog(null)} />}
    </main>
  )
}

function ProfileCard() {
  const { user, setAvatar } = useAuth()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!user) return null

  async function change(file: File | null) {
    const problem = file && checkImageFile(file)
    if (problem) {
      setError(problem)
      return
    }
    setPending(true)
    setError(null)
    try {
      await setAvatar(file && (await prepareImage(file)))
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-label="Profil" className="mt-5 flex flex-col gap-3.5 rounded-2xl border border-line bg-card p-4">
      <div className="flex items-center gap-4">
        <Avatar username={user.username} url={user.avatarUrl} size={80} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-lg font-semibold">@{user.username}</span>
          <span className="truncate text-sm text-muted">{user.email}</span>
        </div>
      </div>
      <FormError message={error} />
      <PhotoPicker
        onPick={(file) => void change(file)}
        disabled={pending}
        className="h-11 rounded-xl border border-field bg-card text-[15px] font-semibold text-ink disabled:opacity-60"
      >
        {pending ? 'Wird gespeichert …' : user.avatarUrl ? 'Profilbild ändern' : 'Profilbild hochladen'}
      </PhotoPicker>
      {user.avatarUrl && (
        <button type="button" disabled={pending} onClick={() => void change(null)} className="-mt-1.5 h-9 text-sm font-semibold text-muted disabled:opacity-60">
          Profilbild entfernen
        </button>
      )}
      <span className="text-[13px] leading-[18px] text-muted">Dein Profilbild sehen andere bei der Suche nach deinem Nutzernamen.</span>
    </section>
  )
}

/** Dark mode (F19). A failed save turns it back, with the reason below the switch. */
function DarkModeSwitch() {
  const { user, setDarkMode } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const trackRef = useRef<HTMLSpanElement>(null)
  const on = user?.darkMode ?? false

  function toggle() {
    inkWipe(trackRef.current!, () => {
      // The browser takes its picture of the new look right after this
      flushSync(() => {
        setError(null)
        setDarkMode(!on).catch((err: unknown) => setError(authErrorMessage(err)))
      })
    })
  }

  return (
    <div className="border-b border-hair">
      <button type="button" role="switch" aria-checked={on} onClick={toggle} className="flex h-14 w-full items-center gap-3 text-left text-[15px] font-medium">
        <RowIcon>
          <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z" />
        </RowIcon>
        <span className="grow">Dark Mode</span>
        <SwitchTrack ref={trackRef} on={on} />
      </button>
      {error && (
        <div className="pb-3">
          <FormError message={error} />
        </div>
      )}
    </div>
  )
}

const ROW = 'flex h-14 items-center gap-3 border-b border-hair text-left text-[15px] font-medium'

function RowIcon({ children }: { children: ReactNode }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-muted">
      {children}
    </svg>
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

/** Starts a new series (F12): deletes every entry and daily photo, today becomes DAY 1. */
function ResetTrackerDialog({ onCancel }: { onCancel: () => void }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function confirm() {
    setPending(true)
    setError(null)
    try {
      await entriesApi.reset()
      // Every cached day, the calendar and the DAY numbers are outdated now
      queryClient.removeQueries({ queryKey: ENTRIES_QUERY_KEY })
      clearSnapshotEntries()
      await navigate('/')
    } catch (err) {
      setError(authErrorMessage(err))
      setPending(false)
    }
  }

  return (
    <ConfirmDialog title="Manchmal braucht es einen Neuanfang – alles wieder auf Null setzen und voll durchstarten?" onCancel={onCancel}>
      <div className="mt-1 flex flex-col gap-3">
        <FormError message={error} />
        <button
          type="button"
          disabled={pending}
          onClick={() => void confirm()}
          className="mt-2 h-12 rounded-xl bg-accent text-[15px] font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
        >
          {pending ? 'Wird zurückgesetzt …' : 'Bestätigen'}
        </button>
        <button type="button" onClick={onCancel} className="h-12 rounded-xl border border-field bg-card text-[15px] font-semibold">
          Abbrechen
        </button>
      </div>
    </ConfirmDialog>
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
        <button type="button" onClick={onCancel} className="h-12 rounded-xl border border-field bg-card text-[15px] font-semibold">
          Abbrechen
        </button>
      </form>
    </ConfirmDialog>
  )
}
