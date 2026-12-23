import type { WeightEntry } from '../today/entries-api'
import { habitIcon } from '../today/tasks'
import { CategoryCard } from './CategoryCard'
import { buildWeightChart, formatKg, weightChange } from './chart'
import { ChartFigure } from './ChartFigure'

type Props = {
  weights: WeightEntry[]
  /** Set for an own habit in kg: it may be a barbell, so its change is not called lost or gained */
  own?: { key: string; name: string }
}

/**
 * Weight since the first entry (wireframe 10d). Hidden without an entry;
 * with a single one there is a dot but no difference yet.
 */
export function WeightCard({ weights, own }: Props) {
  if (weights.length === 0) return null

  const first = weights[0]
  const current = weights[weights.length - 1]
  const hasChange = weights.length > 1
  const change = weightChange(first.weightKg, current.weightKg)
  const amount = formatKg(Math.abs(change))
  const signed = `${change > 0 ? '+' : change < 0 ? '−' : '±'}${amount}`
  const words = own ? signed : `${amount} ${change <= 0 ? 'verloren' : 'zugenommen'}`
  const course = own ? `${own.name}: Verlauf` : 'Gewichtsverlauf'

  return (
    <CategoryCard
      icon={habitIcon(own?.key ?? 'weight')}
      name={own?.name ?? 'Gewicht'}
      result={hasChange ? words : formatKg(current.weightKg)}
      since={hasChange ? `seit Day ${first.dayNumber}` : `an Day ${current.dayNumber}`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] leading-[18px] text-muted">
          {hasChange ? `${own ? 'Verlauf' : 'Gewichtsverlauf'} in kg` : 'Ab dem zweiten Eintrag siehst du deine Veränderung.'}
        </p>
        {hasChange && (
          <span className="flex h-7 shrink-0 items-center gap-1 rounded-full bg-accent-soft px-2.5 text-[13px] leading-[18px] font-bold whitespace-nowrap text-accent-dark">
            {change !== 0 && (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={change < 0 ? 'M12 5v14M6 13l6 6 6-6' : 'M12 19V5M6 11l6-6 6 6'} />
              </svg>
            )}
            {signed}
          </span>
        )}
      </div>
      <ChartFigure
        chart={buildWeightChart(weights)}
        showLine={hasChange}
        label={
          hasChange
            ? `${course} von ${formatKg(first.weightKg)} an Day ${first.dayNumber} auf ${formatKg(current.weightKg)} an Day ${current.dayNumber}`
            : `${own?.name ?? 'Gewicht'} ${formatKg(current.weightKg)} an Day ${current.dayNumber}`
        }
      />
      <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-zinc-100 pt-3">
        {hasChange && <Value label={`Day ${first.dayNumber}`} weight={first} />}
        <Value label={`Aktuell · Day ${current.dayNumber}`} weight={current} className={hasChange ? 'border-l border-zinc-100 pl-3' : ''} />
      </div>
    </CategoryCard>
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
