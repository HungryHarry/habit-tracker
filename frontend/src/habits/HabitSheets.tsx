import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { authErrorMessage } from '../auth/error-messages'
import { FormError } from '../components/AuthLayout'
import { Sheet } from '../components/Sheet'
import { TextField } from '../components/TextField'
import { habitsApi, UNITS, type Habit, type HabitsView } from './habits-api'

const CUSTOM = 'Benutzerdefiniert'

/** New own habit with a name and a unit (wireframe 13b). */
export function AddHabitSheet({ onClose, onSaved }: { onClose: () => void; onSaved: (view: HabitsView) => Promise<void> }) {
  const [name, setName] = useState('')
  const [unit, setUnit] = useState<string>(UNITS[0])
  const [customUnit, setCustomUnit] = useState('')
  const isCustom = unit === CUSTOM
  const finalUnit = (isCustom ? customUnit : unit).trim()
  const complete = name.trim() !== '' && finalUnit !== ''

  const create = useMutation({ mutationFn: () => habitsApi.create(name.trim(), finalUnit), onSuccess: onSaved })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (complete && !create.isPending) create.mutate()
  }

  return (
    <Sheet title="Neues Habit" onClose={onClose}>
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col">
        <TextField label="Name" value={name} maxLength={40} onChange={(event) => setName(event.target.value)} placeholder="z. B. Wasser trinken" autoComplete="off" />
        <span id="habit-unit" className="mt-[18px] text-sm font-medium">
          Einheit
        </span>
        <div role="group" aria-labelledby="habit-unit" className="mt-2 flex flex-wrap gap-2">
          {[...UNITS, CUSTOM].map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={unit === option}
              onClick={() => setUnit(option)}
              className={`h-10 rounded-full border px-3.5 text-sm font-semibold ${unit === option ? 'border-accent bg-accent text-white' : 'border-zinc-300 bg-white text-ink'}`}
            >
              {option}
            </button>
          ))}
        </div>
        {isCustom && (
          <div className="mt-3.5">
            <TextField label="Eigene Einheit" value={customUnit} maxLength={20} onChange={(event) => setCustomUnit(event.target.value)} placeholder="z. B. Seiten, Gläser, Liter" autoComplete="off" />
          </div>
        )}
        {create.isError && (
          <div className="mt-4">
            <FormError message={authErrorMessage(create.error)} />
          </div>
        )}
        <button
          type="submit"
          disabled={!complete || create.isPending}
          className="mt-6 h-13 rounded-[14px] bg-accent text-base font-semibold text-white hover:bg-accent-hover disabled:bg-zinc-100 disabled:text-zinc-500"
        >
          {create.isPending ? 'Speichern …' : 'Habit speichern'}
        </button>
      </form>
    </Sheet>
  )
}

type HabitMenuSheetProps = {
  habit: Habit
  onClose: () => void
  onDeleted: (view: HabitsView) => Promise<void>
}

/** Delete an own habit, unless it is one of the current 5 (wireframes 13f and 13g). */
export function HabitMenuSheet({ habit, onClose, onDeleted }: HabitMenuSheetProps) {
  const remove = useMutation({ mutationFn: () => habitsApi.remove(habit.key), onSuccess: onDeleted })

  return (
    <Sheet title={habit.name} onClose={onClose}>
      <p className="mt-0.5 text-sm text-muted">Eigenes Habit · Einheit: {habit.unit}</p>
      {habit.selected ? (
        <p role="note" className="mt-4 flex gap-2.5 rounded-xl bg-zinc-100 px-3.5 py-3 text-sm text-zinc-700">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px shrink-0">
            <rect x="5" y="11" width="14" height="9" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          Dieses Habit ist gerade in deinen Five Habits. Wähle es ab und übernimm die Auswahl, dann kannst du es löschen.
        </p>
      ) : (
        <p className="mt-4 text-sm text-zinc-700">
          Das Habit wird aus deiner Liste gelöscht. Du kannst danach wieder ein neues eigenes Habit anlegen.
        </p>
      )}
      {remove.isError && (
        <div className="mt-4">
          <FormError message={authErrorMessage(remove.error)} />
        </div>
      )}
      <button
        type="button"
        disabled={habit.selected || remove.isPending}
        onClick={() => remove.mutate()}
        className="mt-5 flex h-13 items-center justify-center gap-2 rounded-[14px] bg-danger text-base font-semibold text-white disabled:bg-zinc-100 disabled:text-zinc-500"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 7h14" />
          <path d="M10 11v6M14 11v6" />
          <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
          <path d="M9 7V4h6v3" />
        </svg>
        {remove.isPending ? 'Wird gelöscht …' : 'Habit löschen'}
      </button>
      <button type="button" data-cancel onClick={onClose} className="mt-2.5 h-13 rounded-[14px] border border-zinc-300 bg-white text-base font-semibold">
        Abbrechen
      </button>
    </Sheet>
  )
}
