import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { authErrorMessage } from '../auth/error-messages'
import { FormError } from '../components/AuthLayout'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { pushApi, type DeviceView, type HourRange, type PushSettings } from './push-api'
import { askPermission, currentSubscription, isIos, pushSupport, subscribe, type PushSupport } from './push-device'

const PUSH_QUERY_KEY = ['push-device']

type Reminder = 'wakeup' | 'evening'

const ITEMS = [
  { key: 'wakeup', label: 'Wakeup Call', hint: 'Erinnert dich morgens an deine Habits', hourKey: 'wakeupHour' },
  { key: 'evening', label: 'Abendreminder', hint: 'Wenn noch Aufgaben offen sind', hourKey: 'eveningHour' },
  { key: 'friendRequests', label: 'Freundesanfragen', hint: 'Wenn dich jemand hinzufügen möchte', hourKey: null },
] as const

const formatHour = (hour: number) => `${String(hour).padStart(2, '0')}:00`

/** Push messages of this device (wireframes 11d and 11e, F18). */
export function NotificationsPage() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: PUSH_QUERY_KEY,
    queryFn: async () => pushApi.device((await currentSubscription())?.endpoint ?? null),
  })
  const [support, setSupport] = useState(pushSupport)
  const [editing, setEditing] = useState<Reminder | null>(null)

  // Coming back from the settings, where the permission may have changed
  useEffect(() => {
    const update = () => setSupport(pushSupport())
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])

  const save = useMutation({
    mutationFn: async ({ view, change, allowed }: { view: DeviceView; change: Partial<PushSettings>; allowed: Promise<boolean> }) => {
      const canSubscribe = (await allowed) && view.publicKey !== null
      setSupport(pushSupport())
      const subscription = (await currentSubscription()) ?? (canSubscribe ? await subscribe(view.publicKey!) : null)
      // Not allowed or the question was dismissed: this device gets no messages
      if (!subscription) return pushApi.device(null)
      return pushApi.saveDevice(subscription, { ...view.settings, ...change })
    },
    onSuccess: async (view) => {
      await queryClient.cancelQueries({ queryKey: PUSH_QUERY_KEY })
      queryClient.setQueryData<DeviceView>(PUSH_QUERY_KEY, view)
      setEditing(null)
    },
  })

  const change = (view: DeviceView, settings: Partial<PushSettings>) => save.mutate({ view, change: settings, allowed: askPermission() })

  const view = query.data
  const problem = view && (view.publicKey === null ? 'server' : support === 'ready' ? null : support)
  // Shows the new position at once; after an error it jumps back
  const settings = view && { ...view.settings, ...(save.isPending && save.variables.change) }

  return (
    <main className="px-5 pt-6">
      <Link to="/account" aria-label="Zurück zum Account" className="-ml-1.5 flex size-11 items-center justify-center text-ink">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </Link>
      <h1 className="mx-1 mt-3 text-3xl font-bold tracking-tight">Benachrichtigungen</h1>
      <p className="mx-1 mt-2 text-base text-muted">Wähle, wofür du Push-Nachrichten bekommen möchtest. Gilt nur für dieses Gerät.</p>

      {query.isPending && (
        <p role="status" className="mt-8 px-1 text-muted">
          Deine Einstellungen werden geladen …
        </p>
      )}
      {query.isError && !view && (
        <div role="alert" className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-line bg-white p-4">
          <p>Deine Einstellungen konnten nicht geladen werden.</p>
          <button type="button" onClick={() => void query.refetch()} className="font-semibold text-accent">
            Erneut versuchen
          </button>
        </div>
      )}

      {view && settings && (
        <div className="mt-6 flex flex-col gap-2.5">
          {problem && <ProblemHint problem={problem} />}
          {save.isError && !editing && <FormError message={authErrorMessage(save.error)} />}
          {ITEMS.map(({ key, label, hint, hourKey }) => (
            <div key={key} className="rounded-2xl border border-line bg-white px-4">
              <button
                type="button"
                role="switch"
                aria-checked={settings[key]}
                aria-label={label}
                aria-describedby={`${key}-hint`}
                disabled={save.isPending || (!!problem && !settings[key])}
                onClick={() => change(view, { [key]: !settings[key] })}
                className="flex min-h-18 w-full items-center gap-4 py-3 text-left"
              >
                <span className={`flex grow flex-col gap-0.5 ${problem && !settings[key] ? 'opacity-50' : ''}`}>
                  <span className="text-base leading-[22px] font-semibold">{label}</span>
                  <span id={`${key}-hint`} className="text-sm text-muted">
                    {hint}
                  </span>
                </span>
                <Track on={settings[key]} locked={!!problem && !settings[key]} />
              </button>
              {hourKey && settings[key] && (
                <div className="flex items-center gap-2 border-t border-zinc-100 py-3">
                  <span className="grow text-[15px] font-medium">Uhrzeit</span>
                  <span className="text-lg font-semibold tabular-nums">{formatHour(settings[hourKey])}</span>
                  <button
                    type="button"
                    aria-label={`Uhrzeit für ${label} ändern`}
                    disabled={save.isPending || !!problem}
                    onClick={() => {
                      save.reset()
                      setEditing(key)
                    }}
                    className="-mr-3 flex size-11 items-center justify-center rounded-xl text-accent disabled:opacity-40"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z" />
                      <path d="M14 6.5l3.5 3.5" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {view && editing && (
        <TimeDialog
          title={editing === 'wakeup' ? 'Wakeup Call' : 'Abendreminder'}
          hour={view.settings[`${editing}Hour`]}
          range={view.hours[editing]}
          pending={save.isPending}
          error={save.isError ? authErrorMessage(save.error) : null}
          onSave={(hour) => change(view, { [`${editing}Hour`]: hour })}
          onCancel={() => setEditing(null)}
        />
      )}
    </main>
  )
}

function Track({ on, locked }: { on: boolean; locked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-7 w-12 shrink-0 rounded-full p-[3px] transition-colors ${on ? 'bg-accent' : locked ? 'bg-zinc-300' : 'bg-zinc-500'}`}
    >
      <span className={`size-[22px] rounded-full bg-white transition-transform motion-reduce:transition-none ${on ? 'translate-x-5' : ''}`} />
    </span>
  )
}

/** Why push messages do not work on this device and what to do about it. */
function ProblemHint({ problem }: { problem: Exclude<PushSupport, 'ready'> | 'server' }) {
  const { title, text } = {
    server: { title: 'Gerade nicht verfügbar', text: 'Push-Nachrichten sind auf dem Server noch nicht eingerichtet.' },
    install: {
      title: 'Lege die App zuerst auf deinen Home-Bildschirm',
      text: 'Tippe in Safari auf Teilen → Zum Home-Bildschirm. Öffne die App danach von dort und schalte die Nachrichten hier ein.',
    },
    outdated: { title: 'iOS-Update nötig', text: 'Push-Nachrichten gibt es ab iOS 16.4. Aktualisiere dein Gerät unter Einstellungen → Allgemein → Softwareupdate.' },
    unsupported: { title: 'Hier nicht möglich', text: 'Dieser Browser unterstützt keine Push-Nachrichten.' },
    denied: {
      title: 'Mitteilungen sind ausgeschaltet',
      text: isIos()
        ? 'Erlaube sie unter Einstellungen → Mitteilungen → Habimons und komm dann hierher zurück.'
        : 'Erlaube sie für diese Seite in den Einstellungen deines Browsers und komm dann hierher zurück.',
    },
  }[problem]
  return (
    <div role="status" className="rounded-2xl border border-accent/30 bg-accent-soft p-4">
      <p className="text-[15px] font-semibold">{title}</p>
      <p className="mt-1 text-sm text-ink">{text}</p>
    </div>
  )
}

type TimeDialogProps = {
  title: string
  hour: number
  range: HourRange
  pending: boolean
  error: string | null
  onSave: (hour: number) => void
  onCancel: () => void
}

function TimeDialog({ title, hour, range, pending, error, onSave, onCancel }: TimeDialogProps) {
  const [draft, setDraft] = useState(hour)
  const step = 'size-12 shrink-0 rounded-xl border border-zinc-300 bg-white text-[22px] disabled:opacity-40'
  return (
    <ConfirmDialog title={title} description="Wann möchtest du erinnert werden?" onCancel={onCancel}>
      <FormError message={error} />
      <div className="my-2 flex items-center gap-3">
        <button type="button" aria-label="Eine Stunde früher" disabled={draft <= range.min} onClick={() => setDraft(draft - 1)} className={step}>
          −
        </button>
        <span aria-live="polite" className="grow text-center text-3xl leading-12 font-bold tabular-nums">
          {formatHour(draft)}
        </span>
        <button type="button" aria-label="Eine Stunde später" disabled={draft >= range.max} onClick={() => setDraft(draft + 1)} className={step}>
          +
        </button>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={() => onSave(draft)}
        className="h-12 rounded-xl bg-accent text-[15px] font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
      >
        {pending ? 'Wird gespeichert …' : 'Uhrzeit übernehmen'}
      </button>
      <button type="button" onClick={onCancel} className="h-12 rounded-xl border border-zinc-300 bg-white text-[15px] font-semibold">
        Abbrechen
      </button>
    </ConfirmDialog>
  )
}
