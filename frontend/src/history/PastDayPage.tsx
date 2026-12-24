import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { DayHeader } from '../today/DayHeader'
import { dayQueryKey, entriesApi, TASK_COUNT, type DayView } from '../today/entries-api'
import { dayTasks } from '../today/tasks'
import { ApiError } from '../lib/api'
import { PhotoViewer } from './PhotoViewer'

/** A past day, read-only and quieter than today (wireframes 3b–3d). */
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
        <div role="alert" className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-line bg-card p-4">
          <p>Dieser Tag konnte nicht geladen werden.</p>
          <button type="button" onClick={() => void query.refetch()} className="font-semibold text-accent-ink">
            Erneut versuchen
          </button>
        </div>
      )}

      {day && (
        <>
          <Summary day={day} />
          <Tasks day={day} onPhoto={() => setPhotoOpen(true)} />
          <BackToToday />
        </>
      )}
      {day && photoOpen && <PhotoViewer url={day.entry.photoUrl} onClose={() => setPhotoOpen(false)} />}
    </main>
  )
}

const CHECK = 'M5 12.5l4.5 4.5L19 7.5'
const CROSS = 'M6 6l12 12M18 6L6 18'

/** How the day went, in one low card so all past days look alike. */
function Summary({ day }: { day: DayView }) {
  const count = `${day.completedCount} von ${TASK_COUNT} Aufgaben erledigt`
  const { title, text, icon, color } = day.done
    ? { title: 'Tag geschafft!', text: 'Diesen Tag hast du gerockt!', icon: CHECK, color: 'border-accent bg-accent text-white' }
    : day.completedCount > 0
      ? { title: 'Tag teilweise geschafft', text: count, icon: CHECK, color: 'border-accent-ink text-accent-ink' }
      : { title: 'Tag nicht getrackt', text: count, icon: CROSS, color: 'border-danger-ink text-danger-ink' }

  return (
    <section className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-card px-[15px] py-[11px]">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full border-2 ${color}`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={icon} />
        </svg>
      </span>
      <div>
        <h2 className="text-base leading-[22px] font-bold">{title}</h2>
        <p className="text-sm text-ink-soft">{text}</p>
      </div>
    </section>
  )
}

/** The 5 tasks without editing; only the photo can be opened. */
function Tasks({ day, onPhoto }: { day: DayView; onPhoto: () => void }) {
  return (
    <ul className="mt-6 flex flex-col gap-2.5">
      {dayTasks(day).map((task) => {
        const { done, value } = task
        const hasPhoto = task.key === 'photo' && day.entry.hasPhoto
        const content = (
          <>
            <span
              className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${done ? 'bg-accent-soft text-accent-ink' : 'bg-hair text-ink-soft'}`}
            >
              {task.icon}
            </span>
            <span className="flex min-w-0 grow flex-col gap-0.5 break-words">
              <span className="text-base font-semibold">{task.title}</span>
              {hasPhoto ? (
                <span className="text-sm font-semibold text-accent-ink">Foto ansehen</span>
              ) : (
                <span className="text-sm text-muted">{value ?? 'Nicht eingetragen'}</span>
              )}
            </span>
            {done ? (
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-400">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="erledigt, nicht mehr änderbar">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </span>
            ) : (
              <span role="img" aria-label="offen, nicht mehr änderbar" className="size-9 shrink-0 rounded-full border-2 border-dashed border-field bg-hair" />
            )}
          </>
        )
        const row = 'flex min-h-[72px] w-full items-center gap-3.5 rounded-2xl border border-line bg-card px-3.5 py-3 text-left'
        return (
          <li key={task.key}>
            {hasPhoto ? (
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
  )
}

/** Jumps to today from any past day. */
function BackToToday() {
  return (
    <div className="mt-5 flex justify-center">
      <Link to="/" className="flex h-11 items-center gap-1.5 rounded-full border border-field bg-card pr-3 pl-4 text-sm font-semibold text-ink">
        zurück zu Heute
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </Link>
    </div>
  )
}
