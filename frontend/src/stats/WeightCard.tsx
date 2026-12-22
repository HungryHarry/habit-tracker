import { useId } from 'react'
import type { WeightEntry } from '../today/entries-api'
import { buildWeightChart, formatKg, weightChange } from './weight-chart'

/**
 * Weight since the first entry (wireframes 12b, 12c and 12d). Hidden without
 * an entry; with a single one there is a dot but no difference yet.
 */
export function WeightCard({ weights }: { weights: WeightEntry[] }) {
  const titleId = useId()
  if (weights.length === 0) return null

  const first = weights[0]
  const current = weights[weights.length - 1]
  const hasChange = weights.length > 1
  const change = weightChange(first.weightKg, current.weightKg)
  const lost = change <= 0
  const amount = formatKg(Math.abs(change))
  const chart = buildWeightChart(weights)

  return (
    <section aria-labelledby={titleId} className="mt-4 flex flex-col rounded-2xl border border-line bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-base leading-[22px] font-semibold">
          Gewicht
        </h2>
        {hasChange && (
          <span className="flex h-7 items-center gap-1 rounded-full bg-accent-soft px-2.5 text-[13px] leading-[18px] font-bold whitespace-nowrap text-accent-dark">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={lost ? 'M12 5v14M6 13l6 6 6-6' : 'M12 19V5M6 11l6-6 6 6'} />
            </svg>
            {lost ? '−' : '+'}
            {amount}
          </span>
        )}
      </div>
      <p className="mt-0.5 text-[13px] leading-[18px] text-muted">
        {hasChange
          ? `${amount} ${lost ? 'verloren' : 'zugenommen'} seit Day ${first.dayNumber}`
          : 'Ab dem zweiten Eintrag siehst du deine Veränderung.'}
      </p>

      <svg
        role="img"
        aria-label={
          hasChange
            ? `Gewichtsverlauf von ${formatKg(first.weightKg)} an Day ${first.dayNumber} auf ${formatKg(current.weightKg)} an Day ${current.dayNumber}`
            : `Gewicht ${formatKg(current.weightKg)} an Day ${current.dayNumber}`
        }
        viewBox="0 0 318 150"
        width="100%"
        className="mt-3 block overflow-visible"
      >
        {chart.grid.map((line) => (
          <g key={line.label}>
            <line x1="30" x2="314" y1={line.y} y2={line.y} className="stroke-zinc-100" />
            <text x="0" y={line.y + 4} fontSize="11" className="fill-zinc-500">
              {line.label}
            </text>
          </g>
        ))}
        {hasChange && (
          <>
            <path d={chart.area} fillOpacity="0.08" className="fill-accent" />
            <path d={chart.line} fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-accent" />
          </>
        )}
        {chart.dots.map((dot) => (
          <circle key={dot.x} cx={dot.x} cy={dot.y} r="2.5" strokeWidth="2" className="fill-white stroke-accent" />
        ))}
        <circle cx={chart.current.x} cy={chart.current.y} r="5" strokeWidth="2" className="fill-accent stroke-accent" />
        {chart.days.map((day) => (
          <text key={day.label} x={day.x} y="146" fontSize="11" textAnchor={day.anchor} className="fill-zinc-500">
            {day.label}
          </text>
        ))}
      </svg>

      <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-zinc-100 pt-3">
        {hasChange && <Value label={`Day ${first.dayNumber}`} weight={first} />}
        <Value label={`Aktuell · Day ${current.dayNumber}`} weight={current} className={hasChange ? 'border-l border-zinc-100 pl-3' : ''} />
      </div>
    </section>
  )
}

function Value({ label, weight, className = '' }: { label: string; weight: WeightEntry; className?: string }) {
  return (
    <div className={`flex flex-col ${className}`}>
      <span className="text-xs text-muted">{label}</span>
      <span className="text-[15px] leading-5 font-bold">{formatKg(weight.weightKg)}</span>
    </div>
  )
}
