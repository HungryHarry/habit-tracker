import { useId, useState } from 'react'
import type { HistorySummary } from '../today/entries-api'
import { Chevron, Collapsible } from './Collapsible'
import { END_CAPS, markerPath, SCALE, scoreLevel, TICKS } from './score'

/** Habit score as a dial (wireframe 10 and "Score G"). Hidden while the data has no score yet. */
export function ScoreCard({ summary: { score, total } }: { summary: HistorySummary }) {
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const infoId = useId()
  if (score === undefined) return null

  return (
    <section aria-labelledby={titleId} className="mt-4 flex flex-col rounded-2xl border border-line bg-card p-4">
      <h2 id={titleId} className="text-base leading-[22px] font-semibold">
        Dein Habit-Score
      </h2>
      <ScoreMeter score={score} days={total} />
      <button
        type="button"
        aria-expanded={open}
        aria-controls={infoId}
        onClick={() => setOpen((value) => !value)}
        className="mt-3 -mb-2 flex min-h-11 items-center justify-between gap-2 border-t border-line text-left text-sm font-semibold"
      >
        Wie wird der Score berechnet?
        <Chevron open={open} />
      </button>
      <Collapsible id={infoId} open={open}>
        <p role="note" className="pt-2 pb-1 text-[13px] leading-[18px] text-muted">
          Jede erledigte Aufgabe bringt 20 Punkte, ein perfekter Tag also 100. Dein Score ist der Durchschnitt aller Tage seit Tag 1. Tage ohne Eintrag zählen 0 Punkte.
        </p>
      </Collapsible>
    </section>
  )
}

function ScoreMeter({ score, days }: { score: number; days: number }) {
  const level = scoreLevel(score)
  const asOf = days > 0 ? `Stand: Tag ${days}` : 'Noch kein Tag gezählt'
  const marker = markerPath(score)
  return (
    <svg role="img" aria-label={`Score ${score} von 100, ${level}. ${asOf}`} viewBox="0 0 318 272" className="mt-3 block w-full" textAnchor="middle">
      {END_CAPS.map(({ path, color }) => (
        <path key={path} d={path} style={{ fill: color, stroke: color }} strokeWidth="10" strokeLinejoin="round" />
      ))}
      {SCALE.map(({ path, color }) => (
        <path key={path} d={path} fill="none" style={{ stroke: color }} strokeWidth="34" />
      ))}
      <path d={TICKS} fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="1.5" strokeLinecap="round" />
      <path d={marker} className="fill-card stroke-card" strokeWidth="12" strokeLinejoin="round" />
      <path d={marker} className="fill-ink stroke-ink" strokeWidth="6" strokeLinejoin="round" />
      <text x="159" y="160" fontSize="68" fontWeight="600" letterSpacing="-2" className="fill-ink">
        {score}
      </text>
      <text x="159" y="186" fontSize="15" fontWeight="600" letterSpacing="0.8" className="fill-accent-ink">
        {level.toUpperCase()}
      </text>
      <g fontSize="12" className="fill-muted">
        <text x="159" y="210">
          {asOf}
        </text>
        <text x="70" y="266" fontWeight="500">
          0
        </text>
        <text x="248" y="266" fontWeight="500">
          100
        </text>
      </g>
    </svg>
  )
}
