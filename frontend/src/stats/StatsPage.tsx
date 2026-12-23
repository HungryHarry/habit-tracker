import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { entriesApi, HISTORY_QUERY_KEY, type History } from '../today/entries-api'
import { dayPath, formatDay } from '../today/format'
import { buildMonth, formatMonth, monthOf, shiftMonth, STATUS_LABEL, type DayStatus, type Month } from './calendar'
import { HabitSummary } from './HabitSummary'
import { PhotosCard } from './PhotosCard'
import { WeightCard } from './WeightCard'

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

/** Stats tab (wireframes 12 to 12d): calendar since registration, status bar, weight and photos. */
export function StatsPage() {
  const history = useQuery({ queryKey: HISTORY_QUERY_KEY, queryFn: entriesApi.history })
  const [month, setMonth] = useState<Month | null>(null)

  const data = history.data
  const shown = month ?? (data ? monthOf(data.today) : null)

  return (
    <main className="px-5 pt-7">
      <div className="flex items-center justify-between px-1">
        <h1 className="text-3xl font-bold tracking-tight">Stats</h1>
        <button
          type="button"
          onClick={() => setMonth(null)}
          className="h-11 rounded-full border border-zinc-300 bg-white px-4 text-sm font-semibold"
        >
          Heute
        </button>
      </div>

      {history.isPending && (
        <p role="status" className="mt-8 px-1 text-muted">
          Deine Stats werden geladen …
        </p>
      )}
      {history.isError && (
        <div role="alert" className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-line bg-white p-4">
          <p>Deine Stats konnten nicht geladen werden.</p>
          <button type="button" onClick={() => void history.refetch()} className="font-semibold text-accent">
            Erneut versuchen
          </button>
        </div>
      )}

      {data && shown && (
        <>
          <Calendar data={data} month={shown} onMonth={setMonth} />
          <HabitSummary summary={data.summary} />
          <WeightCard weights={data.weights ?? []} />
          <PhotosCard count={data.photoCount ?? 0} />
        </>
      )}
    </main>
  )
}

function Calendar({ data, month, onMonth }: { data: History; month: Month; onMonth: (month: Month) => void }) {
  const navigate = useNavigate()
  const counts = new Map(data.days.map((d) => [d.date, d.completedCount]))
  const cells = buildMonth(month, { firstDay: data.firstDay, today: data.today, counts })
  const atStart = month <= monthOf(data.firstDay)
  const atEnd = month >= monthOf(data.today)

  return (
    <section aria-label="Kalender" className="mt-5 flex flex-col gap-2.5 rounded-2xl border border-line bg-white px-4 pt-3 pb-4">
      <div className="flex items-center justify-between">
        <MonthButton label="Vorheriger Monat" disabled={atStart} onClick={() => onMonth(shiftMonth(month, -1))} path="M15 18l-6-6 6-6" className="-ml-2.5" />
        <h2 className="text-base font-semibold">{formatMonth(month)}</h2>
        <MonthButton label="Nächster Monat" disabled={atEnd} onClick={() => onMonth(shiftMonth(month, 1))} path="M9 6l6 6-6 6" className="-mr-2.5" />
      </div>
      <div aria-hidden="true" className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell, i) => {
          if (cell.kind === 'blank') return <div key={`b${i}`} />
          const base = 'flex h-11 min-w-0 flex-col items-center justify-start gap-0.5 rounded-xl pt-1 text-sm leading-[18px]'
          const tone = cell.isToday
            ? 'border-2 border-accent pt-0.5 font-bold text-ink'
            : cell.status === 'done' || cell.status === 'partial'
              ? 'font-semibold text-ink'
              : cell.inRange
                ? 'font-medium text-muted'
                : 'text-zinc-400'
          const content = (
            <>
              <span>{cell.label}</span>
              {cell.status && <StatusIcon status={cell.status} />}
            </>
          )
          if (!cell.inRange) {
            return (
              <div key={cell.date} className={`${base} ${tone}`}>
                {content}
              </div>
            )
          }
          const label = `${formatDay(cell.date)}${cell.isToday ? ', heute' : ''}${cell.status ? `, ${STATUS_LABEL[cell.status]}` : ''}`
          return (
            <button
              key={cell.date}
              type="button"
              aria-label={label}
              onClick={() => void navigate(dayPath(cell.date, cell.isToday))}
              className={`${base} ${tone}`}
            >
              {content}
            </button>
          )
        })}
      </div>
    </section>
  )
}

function StatusIcon({ status }: { status: DayStatus }) {
  if (status === 'missed') {
    return (
      <span role="img" aria-label={STATUS_LABEL.missed} className="flex size-4 shrink-0 items-center justify-center text-danger">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </span>
    )
  }
  return (
    <span
      role="img"
      aria-label={STATUS_LABEL[status]}
      className={`flex size-4 shrink-0 items-center justify-center rounded-full ${status === 'done' ? 'bg-accent text-white' : 'border-[1.5px] border-accent text-accent'}`}
    >
      <svg width="9.6" height="9.6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  )
}

function MonthButton({ label, disabled, onClick, path, className }: { label: string; disabled: boolean; onClick: () => void; path: string; className: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex size-11 items-center justify-center text-ink disabled:text-zinc-300 ${className}`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={path} />
      </svg>
    </button>
  )
}
