import { useId, useState } from 'react'
import type { HistorySummary } from '../today/entries-api'
import { STATUS_LABEL, type DayStatus } from './calendar'
import { habitLevel, percentOf, TIPPING_POINT, type HabitLevel } from './tipping-point'

const TEXT: Record<HabitLevel, { message: string; info: string }> = {
  perfect: {
    message: 'Du liegst über dem Tipping Point. Weiter so!',
    info: 'Ab rund 80 % guten Tagen wird aus einer Routine eine echte Gewohnheit. Achte darauf, mit deinen guten Tagen nicht unter diese Grenze zu fallen.',
  },
  good: {
    message: 'Keep Pushing - Dein Körper wird dir danken!',
    info: 'Ab rund 80 % perfekten Tagen wird aus einer Routine eine echte Gewohnheit. Achte darauf, mit deinen guten Tagen nicht unter diese Grenze zu fallen.',
  },
  below: {
    message: 'Stay Strong - neue Gewohnheiten entstehen nicht von alleine!',
    info: 'Ab rund 80 % perfekten Tagen wird aus einer Routine eine echte Gewohnheit. Achte darauf, mit deinen perfekten Tagen nicht unter diese Grenze zu fallen.',
  },
}

const BAR_COLOR: Record<DayStatus, string> = {
  done: 'bg-accent',
  partial: 'bg-accent-light',
  missed: 'bg-danger',
}

const formatPercent = (days: number, total: number) => `${Math.round(percentOf(days, total))} %`

/** Status bar with the habit tipping point (wireframes 12b, 12c and 12d). */
export function HabitSummary({ summary }: { summary: HistorySummary }) {
  const { total, done, partial, missed } = summary
  const [infoOpen, setInfoOpen] = useState(true)
  const titleId = useId()
  const infoId = useId()
  const text = TEXT[habitLevel(summary)]
  const items: [DayStatus, number][] = [
    ['done', done],
    ['partial', partial],
    ['missed', missed],
  ]
  const segments = items.filter(([, count]) => count > 0)

  return (
    <section aria-labelledby={titleId} className="mt-4 flex flex-col rounded-2xl border border-line bg-white p-4">
      <div className="flex items-baseline justify-between">
        <h2 id={titleId} className="text-base leading-[22px] font-semibold">
          {formatPercent(done, total)} perfekte Tage
        </h2>
        <span className="text-[13px] leading-[18px] text-muted">
          {total} {total === 1 ? 'Tag' : 'Tage'} gesamt
        </span>
      </div>
      <p className="mt-0.5 text-[13px] leading-[18px] text-muted">{text.message}</p>

      <div className="relative mt-3.5">
        <div
          role="img"
          aria-label={`${done} von ${total} Tagen alles geschafft, ${partial} teilweise, ${missed} nichts`}
          className={`flex h-5 gap-0.5 overflow-hidden rounded-[10px] ${total === 0 ? 'bg-zinc-100' : 'bg-white'}`}
        >
          {segments.map(([status, count], i) => (
            <div
              key={status}
              data-status={status}
              // The last segment takes the rest, so the gaps do not push it out of the bar
              style={i === segments.length - 1 ? { flex: 1 } : { width: `${percentOf(count, total)}%` }}
              className={`min-w-1 ${BAR_COLOR[status]}`}
            />
          ))}
        </div>
        <div aria-hidden="true" style={{ left: `${TIPPING_POINT}%` }} className="absolute -top-1 -ml-px h-[34px] w-0.5 rounded-[1px] bg-ink" />
        <div style={{ width: `${TIPPING_POINT}%` }} className="mt-1.5 flex items-center justify-end gap-0.5 pr-1.5">
          <span className="text-xs font-semibold whitespace-nowrap">Habit-Tipping Point · {TIPPING_POINT} %</span>
          <button
            type="button"
            aria-label="Was ist der Habit-Tipping Point?"
            aria-expanded={infoOpen}
            aria-controls={infoId}
            onClick={() => setInfoOpen((open) => !open)}
            className="-my-2 -mr-1.5 flex size-8 items-center justify-center text-muted"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5" />
              <path d="M12 7.5h.01" />
            </svg>
          </button>
        </div>
      </div>

      <div
        id={infoId}
        aria-hidden={!infoOpen}
        className={`grid transition-[grid-template-rows,opacity] duration-[280ms] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${infoOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
      >
        <div className="min-h-0 overflow-hidden">
          <p role="note" className="mt-2.5 rounded-xl bg-zinc-100 px-3 py-2.5 text-[13px] leading-[18px] text-zinc-700">
            {text.info}
          </p>
        </div>
      </div>

      <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-zinc-100 pt-3">
        {items.map(([status, count]) => (
          <div key={status} className="flex min-w-0 items-center gap-2">
            <LegendIcon status={status} />
            <span className="flex flex-col">
              <span className="text-[15px] leading-5 font-bold">
                {count}/{total}
              </span>
              <span className="text-xs text-muted">{formatPercent(count, total)}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

/** Like the calendar icons, but filled with the color of the bar segment. */
function LegendIcon({ status }: { status: DayStatus }) {
  const missed = status === 'missed'
  return (
    <span
      role="img"
      aria-label={STATUS_LABEL[status]}
      className={`flex size-5 shrink-0 items-center justify-center rounded-full ${BAR_COLOR[status]} ${status === 'partial' ? 'border-[1.5px] border-accent text-accent' : 'text-white'}`}
    >
      <svg width={missed ? 11 : 12} height={missed ? 11 : 12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={missed ? 'M6 6l12 12M18 6L6 18' : 'M5 12.5l4.5 4.5L19 7.5'} />
      </svg>
    </span>
  )
}
