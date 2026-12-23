import { useState, type FormEvent } from 'react'
import { FormError } from '../components/AuthLayout'
import { Sheet } from '../components/Sheet'
import { Stepper, StepperField } from '../components/Stepper'
import { SPORT_TYPES, type EntryUpdate, type EntryValues } from './entries-api'
import { parseDecimal } from './format'
import type { Task } from './tasks'
import { MAX_WEIGHT_KG, MIN_WEIGHT_KG, stepWeight, weightText } from './weight-input'

const OTHER = 'Andere'
const MAX_PAGES = 2000
const MAX_MINUTES = 1440
const MINUTES_ERROR = `Bitte eine Dauer zwischen 1 und ${MAX_MINUTES} Minuten eingeben.`

type TaskSheetProps = {
  task: Task
  entry: EntryValues
  /** Last weight of an earlier day, to start from while today has none */
  previousWeightKg: number | null
  pending: boolean
  error: string | null
  onSave: (update: EntryUpdate) => void
  onClose: () => void
}

/** Edit sheet for one task. Saving sends only that task's field. */
export function TaskSheet({ task, entry, previousWeightKg, pending, error, onSave, onClose }: TaskSheetProps) {
  const [pages, setPages] = useState<number | null>(entry.pagesRead ?? 10)
  // Fixed while the sheet is open, so an update in the background does not swap the input
  const [startWeight] = useState(entry.weightKg ?? previousWeightKg)
  const [weight, setWeight] = useState(startWeight === null ? '' : weightText(startWeight))
  const initialType = entry.sport?.type ?? 'Laufen'
  const isKnownType = (SPORT_TYPES as readonly string[]).includes(initialType)
  const [sportChoice, setSportChoice] = useState<string>(isKnownType ? initialType : OTHER)
  const [otherSport, setOtherSport] = useState(isKnownType ? '' : initialType)
  const [sportMinutes, setSportMinutes] = useState<number | null>(entry.sport?.minutes ?? 30)
  const [mobilityMinutes, setMobilityMinutes] = useState<number | null>(entry.mobilityMinutes ?? 15)
  const [validation, setValidation] = useState<string | null>(null)

  const hasValue = task.value(entry) !== null

  function buildUpdate(): EntryUpdate | string {
    switch (task.key) {
      case 'reading':
        if (!pages) return `Bitte eine Seitenzahl zwischen 1 und ${MAX_PAGES} eingeben.`
        return { pagesRead: pages }
      case 'weight': {
        const kg = parseDecimal(weight)
        if (kg === null || kg < MIN_WEIGHT_KG || kg > MAX_WEIGHT_KG) return 'Bitte ein Gewicht zwischen 20 und 400 kg eingeben.'
        if (Math.abs(kg * 100 - Math.round(kg * 100)) > 1e-6) return 'Bitte höchstens 2 Nachkommastellen eingeben.'
        return { weightKg: kg }
      }
      case 'sport': {
        const type = sportChoice === OTHER ? otherSport.trim() : sportChoice
        if (!type) return 'Bitte gib eine Sportart ein.'
        if (!sportMinutes) return MINUTES_ERROR
        return { sport: { type, minutes: sportMinutes } }
      }
      case 'mobility':
        if (!mobilityMinutes) return MINUTES_ERROR
        return { mobilityMinutes }
      case 'photo':
        return 'Das Tagesfoto hat einen eigenen Dialog.'
    }
  }

  function clearUpdate(): EntryUpdate {
    switch (task.key) {
      case 'reading':
        return { pagesRead: null }
      case 'weight':
        return { weightKg: null }
      case 'sport':
        return { sport: null }
      default:
        return { mobilityMinutes: null }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const update = buildUpdate()
    if (typeof update === 'string') {
      setValidation(update)
      return
    }
    setValidation(null)
    onSave(update)
  }

  const chipClass = (active: boolean) =>
    `h-10 rounded-full border px-4 text-[15px] font-medium ${active ? 'border-ink bg-ink text-ground' : 'border-field bg-card text-ink'}`

  return (
    <Sheet title={task.title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col">
        {task.key === 'reading' && (
          <>
            <label htmlFor="pages" className="mt-5 text-sm font-medium">Gelesene Seiten</label>
            <Stepper id="pages" value={pages} onChange={setPages} step={1} min={1} max={MAX_PAGES} unit="Seiten" unitLabel="Seiten" />
          </>
        )}

        {task.key === 'weight' && startWeight !== null && (
          <>
            <label htmlFor="weight" className="mt-5 text-sm font-medium">Gewicht heute</label>
            <StepperField
              id="weight"
              text={weight}
              inputMode="decimal"
              onText={setWeight}
              unit="kg"
              stepLabel="0,1 kg"
              onLess={parseDecimal(weight) === MIN_WEIGHT_KG ? null : () => setWeight(stepWeight(weight, -1, startWeight))}
              onMore={parseDecimal(weight) === MAX_WEIGHT_KG ? null : () => setWeight(stepWeight(weight, 1, startWeight))}
            />
          </>
        )}

        {task.key === 'weight' && startWeight === null && (
          <label className="mt-5 flex flex-col gap-2 text-sm font-medium">
            Gewicht in kg
            <input
              type="text"
              inputMode="decimal"
              value={weight}
              onChange={(event) => setWeight(event.target.value)}
              placeholder="z. B. 78,4"
              className="h-12 rounded-xl border border-field px-3.5 text-xl font-semibold outline-none focus:outline-2 focus:outline-accent-ink"
            />
          </label>
        )}

        {task.key === 'sport' && (
          <>
            <span id="sport-type" className="mt-5 text-sm font-medium">Sportart</span>
            <div role="group" aria-labelledby="sport-type" className="mt-2 flex flex-wrap gap-2">
              {[...SPORT_TYPES, OTHER].map((type) => (
                <button key={type} type="button" aria-pressed={sportChoice === type} onClick={() => setSportChoice(type)} className={chipClass(sportChoice === type)}>
                  {type}
                </button>
              ))}
            </div>
            {sportChoice === OTHER && (
              <label className="mt-3 flex flex-col gap-2 text-sm font-medium">
                Welche Sportart?
                <input
                  type="text"
                  value={otherSport}
                  maxLength={50}
                  onChange={(event) => setOtherSport(event.target.value)}
                  placeholder="z. B. Yoga"
                  className="h-12 rounded-xl border border-field px-3.5 text-base font-normal outline-none focus:outline-2 focus:outline-accent-ink"
                />
              </label>
            )}
            <label htmlFor="sport-minutes" className="mt-5 text-sm font-medium">Dauer</label>
            <Stepper id="sport-minutes" value={sportMinutes} onChange={setSportMinutes} step={5} min={1} max={MAX_MINUTES} unit="Min." unitLabel="Minuten" />
          </>
        )}

        {task.key === 'mobility' && (
          <>
            <label htmlFor="mobility-minutes" className="mt-5 text-sm font-medium">Dauer</label>
            <Stepper id="mobility-minutes" value={mobilityMinutes} onChange={setMobilityMinutes} step={5} min={1} max={MAX_MINUTES} unit="Min." unitLabel="Minuten" />
          </>
        )}

        <div className="mt-4">
          <FormError message={validation ?? error} />
        </div>
        <p className="mt-3 text-[13px] leading-[18px] text-muted">Du kannst den Eintrag heute bis 23:59 noch ändern.</p>

        <button type="submit" disabled={pending} className="mt-6 h-13 rounded-[14px] bg-accent text-base font-semibold text-white hover:bg-accent-hover disabled:opacity-60">
          {pending ? 'Speichern …' : 'Speichern'}
        </button>
        {hasValue && (
          <button type="button" disabled={pending} onClick={() => onSave(clearUpdate())} className="mt-3 h-12 rounded-[14px] text-base font-semibold text-danger-ink disabled:opacity-60">
            Eintrag entfernen
          </button>
        )}
      </form>
    </Sheet>
  )
}
