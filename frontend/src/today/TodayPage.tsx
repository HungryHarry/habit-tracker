import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { authErrorMessage } from '../auth/error-messages'
import { Avatar } from '../components/Avatar'
import { prepareImage } from '../photos/prepare-image'
import { ApiError } from '../lib/api'
import { entriesApi, TASK_COUNT, TODAY_QUERY_KEY, type DayView, type EntryUpdate } from './entries-api'
import { formatDay } from './format'
import { PhotoSheet } from './PhotoSheet'
import { TaskSheet } from './TaskSheet'
import { TASKS, type Task } from './tasks'

function saveErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === 'DAY_LOCKED') {
    return 'Dieser Tag ist schon abgeschlossen. Die Liste zeigt jetzt den neuen Tag.'
  }
  if (error instanceof ApiError && (error.code === 'UNSUPPORTED_IMAGE' || error.code === 'STORAGE_DISABLED')) {
    return authErrorMessage(error)
  }
  if (error instanceof ApiError && error.status === 413) return 'Das Bild ist zu groß (höchstens 10 MB).'
  if (error instanceof ApiError && error.status === 400) return 'Bitte prüfe deine Eingabe.'
  return 'Speichern hat nicht geklappt. Bitte versuche es noch einmal.'
}

type Change =
  | { date: string; kind: 'values'; update: EntryUpdate }
  | { date: string; kind: 'photo'; file: File }
  | { date: string; kind: 'removePhoto' }

/** Today's list with the 5 tasks (wireframes 3–5). */
export function TodayPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [openTask, setOpenTask] = useState<Task | null>(null)
  const today = useQuery({ queryKey: TODAY_QUERY_KEY, queryFn: entriesApi.today })

  const save = useMutation({
    mutationFn: async (change: Change) => {
      switch (change.kind) {
        case 'values':
          return entriesApi.update(change.date, change.update)
        case 'photo':
          return entriesApi.uploadPhoto(change.date, await prepareImage(change.file))
        case 'removePhoto':
          return entriesApi.removePhoto(change.date)
      }
    },
    onSuccess: (day) => {
      queryClient.setQueryData<DayView>(TODAY_QUERY_KEY, day)
      setOpenTask(null)
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'DAY_LOCKED') {
        void queryClient.invalidateQueries({ queryKey: TODAY_QUERY_KEY })
      }
    },
  })

  function open(task: Task) {
    save.reset()
    setOpenTask(task)
  }

  const day = today.data

  return (
    <main className="px-5 pt-7">
      <header className="flex items-start justify-between px-1">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-medium text-muted">{day ? formatDay(day.date) : '\u00a0'}</span>
          <h1 className="text-3xl font-bold tracking-tight">Heute</h1>
        </div>
        <Link
          to="/account"
          aria-label={`Account von ${user?.username ?? ''}`}
          className="rounded-full"
        >
          {user && <Avatar username={user.username} url={user.avatarUrl} size={44} />}
        </Link>
      </header>

      {today.isPending && (
        <p role="status" className="mt-8 px-1 text-muted">
          Deine Aufgaben werden geladen …
        </p>
      )}

      {today.isError && (
        <div role="alert" className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-line bg-white p-4">
          <p>Deine Aufgaben konnten nicht geladen werden.</p>
          <button type="button" onClick={() => void today.refetch()} className="font-semibold text-accent">
            Erneut versuchen
          </button>
        </div>
      )}

      {day && (
        <>
          {day.done ? <DoneBanner /> : <Progress completed={day.completedCount} />}

          <ul className="mt-6 flex flex-col gap-2.5">
            {TASKS.map((task) => {
              const value = task.value(day.entry)
              const done = value !== null
              return (
                <li key={task.key}>
                  <button
                    type="button"
                    onClick={() => open(task)}
                    aria-label={`${task.title}: ${done ? `${value}, erledigt` : 'offen'}`}
                    className="flex min-h-[72px] w-full items-center gap-3.5 rounded-2xl border border-line bg-white px-3.5 py-3 text-left"
                  >
                    <span
                      className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${done ? 'bg-accent-soft text-accent' : 'bg-zinc-100 text-zinc-700'}`}
                    >
                      {task.icon}
                    </span>
                    <span className="flex grow flex-col gap-0.5">
                      <span className="text-base font-semibold">{task.title}</span>
                      <span className="text-sm text-muted">{value ?? task.prompt}</span>
                    </span>
                    {done ? (
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="erledigt">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      </span>
                    ) : (
                      <span role="img" aria-label="offen" className="size-9 shrink-0 rounded-full border-2 border-zinc-400" />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
          {day.done && <p className="mt-3 px-1 text-[13px] text-muted">Antippen zum Korrigieren, bis heute 23:59.</p>}

          {openTask?.key === 'photo' && (
            <PhotoSheet
              photoUrl={day.entry.photoUrl}
              pending={save.isPending}
              error={save.isError ? saveErrorMessage(save.error) : null}
              onSave={(file) => save.mutate({ date: day.date, kind: 'photo', file })}
              onRemove={() => save.mutate({ date: day.date, kind: 'removePhoto' })}
              onClose={() => setOpenTask(null)}
            />
          )}
          {openTask && openTask.key !== 'photo' && (
            <TaskSheet
              key={openTask.key}
              task={openTask}
              entry={day.entry}
              pending={save.isPending}
              error={save.isError ? saveErrorMessage(save.error) : null}
              onSave={(update) => save.mutate({ date: day.date, kind: 'values', update })}
              onClose={() => setOpenTask(null)}
            />
          )}
        </>
      )}
    </main>
  )
}

function Progress({ completed }: { completed: number }) {
  return (
    <section aria-label="Fortschritt" className="mt-5 flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
      <div className="flex items-baseline justify-between">
        <span className="text-[15px] font-semibold">
          {completed} von {TASK_COUNT} erledigt
        </span>
        <span className="text-[13px] text-muted">Bearbeitbar bis 23:59</span>
      </div>
      <div aria-hidden="true" className="grid grid-cols-5 gap-1.5">
        {Array.from({ length: TASK_COUNT }, (_, i) => (
          <div key={i} className={`h-1.5 rounded-full ${i < completed ? 'bg-accent' : 'bg-line'}`} />
        ))}
      </div>
    </section>
  )
}

function DoneBanner() {
  return (
    <section className="mt-5 flex flex-col items-center gap-2.5 rounded-[20px] bg-accent px-6 py-7 text-center text-white">
      <div className="flex size-16 items-center justify-center rounded-full bg-white text-accent">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </div>
      <h2 className="mt-1.5 text-2xl font-bold">Tag geschafft!</h2>
      <p className="text-[15px]">Alle 5 Aufgaben erledigt. Morgen geht es weiter.</p>
    </section>
  )
}
