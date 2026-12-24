import type { ReactNode } from 'react'
import type { DayHabit, SharedValues } from './entries-api'
import { formatSport, formatWeight } from './format'

export type TaskKey = 'reading' | 'photo' | 'weight' | 'sport' | 'mobility'

export type Task = {
  key: TaskKey
  title: string
  prompt: string
  icon: ReactNode
  /** Display value when done, otherwise null. */
  value: (entry: SharedValues) => string | null
}

const icon = (path: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {path}
  </svg>
)

/** The built-in habits, in the order of the wireframes. */
export const TASKS: Task[] = [
  {
    key: 'reading',
    title: 'Lesen',
    prompt: 'Seiten eintragen',
    icon: icon(
      <>
        <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z" />
        <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" />
      </>,
    ),
    value: (e) => (e.pagesRead === null ? null : `${e.pagesRead} ${e.pagesRead === 1 ? 'Seite' : 'Seiten'}`),
  },
  {
    key: 'photo',
    title: 'Tagesfoto',
    prompt: 'Foto hochladen',
    icon: icon(
      <>
        <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.5-2h5.6l1.5 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
        <circle cx="12" cy="13" r="3.2" />
      </>,
    ),
    value: (e) => (e.hasPhoto ? 'hochgeladen' : null),
  },
  {
    key: 'weight',
    title: 'Gewicht',
    prompt: 'Gewicht eintragen',
    icon: icon(
      <>
        <rect x="3" y="3" width="18" height="18" rx="4" />
        <path d="M6.5 9.2a8 8 0 0 1 11 0L14.8 13H9.2z" />
        <path d="M12 13l1.2-2.8" />
      </>,
    ),
    value: (e) => (e.weightKg === null ? null : formatWeight(e.weightKg)),
  },
  {
    key: 'sport',
    title: 'Sport',
    prompt: 'Sportart und Dauer eintragen',
    icon: icon(<path d="M3 12h4l2.5-6 5 12 2.5-6h4" />),
    value: (e) => (e.sport === null ? null : formatSport(e.sport)),
  },
  {
    key: 'mobility',
    title: 'Stretching / Mobility',
    prompt: 'Dauer eintragen',
    icon: icon(
      <>
        <circle cx="12" cy="5" r="2" />
        <path d="M12 7.5v6" />
        <path d="M5 10l7 1.5 7-1.5" />
        <path d="M9 20l3-6.5 3 6.5" />
      </>,
    ),
    value: (e) => (e.mobilityMinutes === null ? null : `${e.mobilityMinutes} Min.`),
  },
]

/** Target: the same icon for every own habit for now (wireframe 10f) */
const OWN_ICON = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
  </>,
)

/** Icon of a built-in habit, or the target for own ones */
export const habitIcon = (key: string): ReactNode => TASKS.find((task) => task.key === key)?.icon ?? OWN_ICON

/** "Minuten" is shortened wherever it follows a number */
export const shortUnit = (unit: string) => (unit === 'Minuten' ? 'Min.' : unit)

export type DayTask = {
  key: string
  title: string
  prompt: string
  icon: ReactNode
  done: boolean
  /** What to show when done: the value, or "erledigt" when it was deleted later */
  value: string | null
  /** Set for the built-in habits */
  builtIn: Task | null
  /** Set for own habits */
  own: DayHabit | null
}

/** The 5 habits of a day, ready to display. */
export function dayTasks(day: { habits?: DayHabit[]; entry: SharedValues }): DayTask[] {
  if (!day.habits) return TASKS.map((task) => builtInTask(task, day.entry, task.value(day.entry) !== null))
  return day.habits.flatMap((habit): DayTask[] => {
    if (!habit.own) {
      const task = TASKS.find(({ key }) => key === habit.key)
      return task ? [builtInTask(task, day.entry, habit.done)] : []
    }
    return [
      {
        key: habit.key,
        title: habit.name,
        prompt: `${habit.unit} eintragen`,
        icon: OWN_ICON,
        done: habit.done,
        value: habit.value !== null ? `${habit.value.toLocaleString('de-DE')} ${shortUnit(habit.unit)}` : habit.done ? 'erledigt' : null,
        builtIn: null,
        own: habit,
      },
    ]
  })
}

function builtInTask(task: Task, entry: SharedValues, done: boolean): DayTask {
  const { key, title, prompt, icon } = task
  return { key, title, prompt, icon, done, value: done ? (task.value(entry) ?? 'erledigt') : null, builtIn: task, own: null }
}
