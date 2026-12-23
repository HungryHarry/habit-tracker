import type { Chart } from './chart'

/** Line chart of a category (wireframe 10d); a single point has no line. */
export function ChartFigure({ chart, label, showLine = true }: { chart: Chart; label: string; showLine?: boolean }) {
  return (
    <svg role="img" aria-label={label} viewBox="0 0 318 150" width="100%" className="mt-2 block overflow-visible">
      {chart.grid.map((line) => (
        <g key={line.label}>
          <line x1="30" x2="314" y1={line.y} y2={line.y} className="stroke-zinc-100" />
          <text x="0" y={line.y + 4} fontSize="11" className="fill-zinc-500">
            {line.label}
          </text>
        </g>
      ))}
      {showLine && (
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
  )
}
