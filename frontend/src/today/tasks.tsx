import type { ReactNode } from 'react'
import type { EntryValues } from './entries-api'
import { formatSport, formatWeight } from './format'

export type TaskKey = 'reading' | 'photo' | 'weight' | 'sport' | 'mobility'

export type Task = {
  key: TaskKey
  title: string
  prompt: string
  icon: ReactNode
  /** Display value when done, otherwise null. */
  value: (entry: EntryValues) => string | null
  /** The photo upload comes in a later step. */
  available: boolean
}

const icon = (path: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {path}
  </svg>
)

/** The 5 fixed daily tasks (ADR-2), in the order of the wireframes. */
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
    available: true,
  },
  {
    key: 'photo',
    title: 'Tagesfoto',
    prompt: 'Foto-Upload kommt bald',
    icon: icon(
      <>
        <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.5-2h5.6l1.5 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
        <circle cx="12" cy="13" r="3.2" />
      </>,
    ),
    value: (e) => (e.hasPhoto ? 'hochgeladen' : null),
    available: false,
  },
  {
    key: 'weight',
    title: 'Gewicht',
    prompt: 'Gewicht eintragen',
    icon: icon(
      <>
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <path d="M8.5 9.5a5 5 0 0 1 7 0" />
        <path d="M12 9.5l1.2-1.6" />
      </>,
    ),
    value: (e) => (e.weightKg === null ? null : formatWeight(e.weightKg)),
    available: true,
  },
  {
    key: 'sport',
    title: 'Sport',
    prompt: 'Sportart und Dauer eintragen',
    icon: icon(<path d="M3 12h4l2.5-6 5 12 2.5-6h4" />),
    value: (e) => (e.sport === null ? null : formatSport(e.sport)),
    available: true,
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
    available: true,
  },
]
