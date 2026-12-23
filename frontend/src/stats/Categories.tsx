import type { Category, History } from '../today/entries-api'
import { habitIcon, shortUnit } from '../today/tasks'
import { CategoryCard } from './CategoryCard'
import { buildTotalChart, totalOf } from './chart'
import { ChartFigure } from './ChartFigure'
import { PhotosCard } from './PhotosCard'
import { WeightCard } from './WeightCard'

const CAPTION: Record<string, string> = {
  reading: 'Gelesene Seiten, zusammengezählt',
  sport: 'Minuten Sport, zusammengezählt',
  mobility: 'Minuten Stretching / Mobility, zusammengezählt',
}

const DAY_MS = 86_400_000

/** One card per habit with entries, in the order of wireframe 10d and own habits last. */
export function Categories({ history }: { history: History }) {
  const { weights = [], photoCount = 0, categories = [] } = history
  if (weights.length === 0 && photoCount === 0 && categories.length === 0) return null

  const today = Math.round((Date.parse(history.today) - Date.parse(history.firstDay)) / DAY_MS) + 1
  const reading = categories.filter(({ key }) => key === 'reading')
  const others = categories.filter(({ key }) => key !== 'reading')
  const card = (category: Category) => <ValueCard key={category.key} category={category} today={today} />

  return (
    <section aria-labelledby="categories-title" className="mt-5 flex flex-col gap-2.5">
      <h2 id="categories-title" className="px-1 text-sm font-semibold text-muted">
        Kategorien
      </h2>
      <WeightCard weights={weights} />
      {reading.map(card)}
      <PhotosCard count={photoCount} />
      {others.map(card)}
    </section>
  )
}

function ValueCard({ category, today }: { category: Category; today: number }) {
  const { key, name, unit, own, values } = category
  // Adding up a weight says nothing, so own habits in kg show their course
  if (own && unit.toLowerCase() === 'kg') {
    return <WeightCard own={category} weights={values.map(({ dayNumber, value }) => ({ dayNumber, weightKg: value }))} />
  }

  const total = totalOf(values)
  const unitLabel = key === 'reading' && total === 1 ? 'Seite' : shortUnit(unit)
  const result = `${total.toLocaleString('de-DE')} ${unitLabel}`
  return (
    <CategoryCard icon={habitIcon(key)} name={name} result={result} since="seit Day 1">
      <p className="text-[13px] leading-[18px] text-muted">{CAPTION[key] ?? `${unit}, zusammengezählt`}</p>
      <ChartFigure chart={buildTotalChart(values, today)} label={`${name}: ${result} von Day 1 bis Day ${today}`} />
    </CategoryCard>
  )
}
