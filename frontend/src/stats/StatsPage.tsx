import { useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { entriesApi, HISTORY_QUERY_KEY, type History } from '../today/entries-api'
import { dayPath, formatDay } from '../today/format'
import { buildMonth, formatMonth, monthOf, shiftMonth, type DayStatus, type Month } from './calendar'

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

const STATUS_LABEL: Record<DayStatus, string> = {
  done: 'alle Aufgaben geschafft',
  partial: 'teilweise geschafft',
  missed: 'nichts geschafft',
}

/** Stats tab (wireframe 12): calendar since registration and counters. */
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
          <Summary data={data} />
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
              {cell.status && <StatusIcon status={cell.status} size={16} />}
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

function Summary({ data }: { data: History }) {
  const { total, done, partial, missed } = data.summary
  const items: [DayStatus, number][] = [
    ['done', done],
    ['partial', partial],
    ['missed', missed],
  ]
  return (
    <section aria-label="Zusammenfassung" className="mt-4 grid grid-cols-3 rounded-2xl border border-line bg-white p-4">
      {items.map(([status, count], i) => (
        <div key={status} className={`flex flex-col items-center gap-1.5 ${i > 0 ? 'border-l border-zinc-100' : ''}`}>
          <StatusIcon status={status} size={32} />
          <span className="text-xl font-bold" aria-label={`${count} von ${total} Tagen ${STATUS_LABEL[status]}`}>
            {count}/{total}
          </span>
        </div>
      ))}
    </section>
  )
}

function StatusIcon({ status, size }: { status: DayStatus; size: number }) {
  const check = (stroke: string, width: number): ReactNode => (
    <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
  const box = { width: size, height: size }
  if (status === 'done') {
    return (
      <span role="img" aria-label={STATUS_LABEL.done} style={box} className="flex shrink-0 items-center justify-center rounded-full bg-accent">
        {check('#fff', size > 20 ? 3.4 : 4)}
      </span>
    )
  }
  if (status === 'partial') {
    return (
      <span
        role="img"
        aria-label={STATUS_LABEL.partial}
        style={box}
        className={`flex shrink-0 items-center justify-center rounded-full border-accent ${size > 20 ? 'border-2' : 'border-[1.5px]'}`}
      >
        {check('#9400d3', size > 20 ? 3.4 : 4)}
      </span>
    )
  }
  return (
    <span role="img" aria-label={STATUS_LABEL.missed} style={box} className="flex shrink-0 items-center justify-center">
      <svg width={size > 20 ? 26 : 14} height={size > 20 ? 26 : 14} viewBox="0 0 24 24" fill="none" stroke="#b91c1c" strokeWidth={size > 20 ? 3 : 3.4} strokeLinecap="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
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
