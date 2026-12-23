import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { DayHeader } from '../today/DayHeader'
import { dayQueryKey, entriesApi, type DayView } from '../today/entries-api'
import { DoneBanner, Progress } from '../today/TodayPage'
import { dayTasks } from '../today/tasks'
import { ApiError } from '../lib/api'
import { PhotoViewer } from './PhotoViewer'

/** A past day, read-only (wireframes "Previous Day complete / not complete"). */
export function PastDayPage() {
  const { date = '' } = useParams()
  const [photoOpen, setPhotoOpen] = useState(false)
  const query = useQuery({ queryKey: dayQueryKey(date), queryFn: () => entriesApi.day(date), retry: false })
  const day = query.data

  if (day?.isToday) return <Navigate to="/" replace />
  if (query.error instanceof ApiError && (query.error.status === 404 || query.error.status === 400)) {
    return <Navigate to="/" replace />
  }

  return (
    <main className="px-5 pt-7">
      <DayHeader day={day} />

      {query.isPending && (
        <p role="status" className="mt-8 px-1 text-muted">
          Der Tag wird geladen …
        </p>
      )}
      {query.isError && (
        <div role="alert" className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-line bg-white p-4">
          <p>Dieser Tag konnte nicht geladen werden.</p>
          <button type="button" onClick={() => void query.refetch()} className="font-semibold text-accent">
            Erneut versuchen
          </button>
        </div>
      )}

      {day && (day.done ? <DoneDay day={day} onPhoto={() => setPhotoOpen(true)} /> : <OpenDay day={day} onPhoto={() => setPhotoOpen(true)} />)}
      {day && photoOpen && <PhotoViewer url={day.entry.photoUrl} onClose={() => setPhotoOpen(false)} />}
    </main>
  )
}

/** All 5 done: banner and the list of entries. */
function DoneDay({ day, onPhoto }: { day: DayView; onPhoto: () => void }) {
  return (
    <>
      <DoneBanner text="Diesen Tag hast du gerockt!" />
      <h2 className="mx-1 mt-7 mb-2.5 text-sm font-semibold text-muted">Deine Einträge</h2>
      <ul className="flex flex-col rounded-2xl border border-line bg-white px-4 py-1">
        {dayTasks(day).map((task) => (
          <li key={task.key} className="flex min-h-12 items-center justify-between gap-3 border-b border-zinc-100 text-[15px] last:border-b-0">
            <span className="min-w-0 break-words">{task.title}</span>
            {task.key === 'photo' ? (
              <button type="button" onClick={onPhoto} className="flex h-11 items-center font-semibold text-accent">
                ansehen
              </button>
            ) : (
              <span className="shrink-0 font-semibold">{task.value}</span>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

/** Not all done: progress and the tasks, without editing. */
function OpenDay({ day, onPhoto }: { day: DayView; onPhoto: () => void }) {
  return (
    <>
      <Progress completed={day.completedCount} editable={false} />
      <ul className="mt-6 flex flex-col gap-2.5">
        {dayTasks(day).map((task) => {
          const { done, value } = task
          const content = (
            <>
              <span
                className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${done ? 'bg-accent-soft text-accent' : 'bg-zinc-100 text-zinc-700'}`}
              >
                {task.icon}
              </span>
              <span className="flex min-w-0 grow flex-col gap-0.5 break-words">
                <span className="text-base font-semibold">{task.title}</span>
                <span className="text-sm text-muted">{value ?? 'nicht erledigt'}</span>
              </span>
              {done ? (
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-400">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="erledigt, nicht mehr änderbar">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
              ) : (
                <span role="img" aria-label="offen, nicht mehr änderbar" className="size-9 shrink-0 rounded-full border-2 border-dashed border-zinc-300 bg-zinc-100" />
              )}
            </>
          )
          const row = 'flex min-h-[72px] w-full items-center gap-3.5 rounded-2xl border border-line bg-white px-3.5 py-3 text-left'
          return (
            <li key={task.key}>
              {task.key === 'photo' && done ? (
                <button type="button" onClick={onPhoto} aria-label="Tagesfoto ansehen" className={row}>
                  {content}
                </button>
              ) : (
                <div className={row}>{content}</div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
