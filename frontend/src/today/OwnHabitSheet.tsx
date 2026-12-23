import { useState, type FormEvent } from 'react'
import { FormError } from '../components/AuthLayout'
import { Sheet } from '../components/Sheet'
import { StepperField } from '../components/Stepper'
import type { DayHabit, EntryUpdate, ValueRule } from './entries-api'
import { formatNumber, parseDecimal } from './format'

const STEPS: Record<string, number> = { Minuten: 5, Schritte: 500 }

type OwnHabitSheetProps = {
  habit: DayHabit & { rule: ValueRule }
  pending: boolean
  error: string | null
  onSave: (update: EntryUpdate) => void
  onClose: () => void
}

/** Edit sheet for an own habit: one number in its unit. Starts empty, looks like wireframe 5. */
export function OwnHabitSheet({ habit, pending, error, onSave, onClose }: OwnHabitSheetProps) {
  const { wholeNumber, max } = habit.rule
  const [text, setText] = useState(habit.value === null ? '' : formatNumber(habit.value))
  const [validation, setValidation] = useState<string | null>(null)
  const step = STEPS[habit.unit] ?? 1
  const current = parseDecimal(text) ?? 0

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = parseDecimal(text)
    if (value === null || value <= 0 || value > max) {
      setValidation(`Bitte eine Zahl größer als 0 und höchstens ${max.toLocaleString('de-DE')} eingeben.`)
      return
    }
    if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) {
      setValidation('Bitte höchstens 2 Nachkommastellen eingeben.')
      return
    }
    setValidation(null)
    onSave({ habitValues: { [habit.key]: value } })
  }

  const move = (amount: number) => () => setText(formatNumber(Math.min(max, Math.round((current + amount) * 100) / 100)))

  return (
    <Sheet title={habit.name} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col">
        <label htmlFor="own-value" className="mt-5 text-sm font-medium">
          Wert heute
        </label>
        <StepperField
          id="own-value"
          text={text}
          inputMode={wholeNumber ? 'numeric' : 'decimal'}
          onText={(next) => setText(wholeNumber ? next.replace(/\D/g, '') : next)}
          unit={habit.unit === 'Minuten' ? 'Min.' : habit.unit}
          stepLabel={`${step} ${habit.unit}`}
          onLess={current > step ? move(-step) : null}
          onMore={current < max ? move(step) : null}
        />
        <div className="mt-4">
          <FormError message={validation ?? error} />
        </div>
        <p className="mt-3 text-[13px] leading-[18px] text-muted">Du kannst den Eintrag heute bis 23:59 noch ändern.</p>
        <button type="submit" disabled={pending} className="mt-6 h-13 rounded-[14px] bg-accent text-base font-semibold text-white hover:bg-accent-hover disabled:opacity-60">
          {pending ? 'Speichern …' : 'Speichern'}
        </button>
        {habit.done && (
          <button type="button" disabled={pending} onClick={() => onSave({ habitValues: { [habit.key]: null } })} className="mt-3 h-12 rounded-[14px] text-base font-semibold text-danger-ink disabled:opacity-60">
            Eintrag entfernen
          </button>
        )}
      </form>
    </Sheet>
  )
}
