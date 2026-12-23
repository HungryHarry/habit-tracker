import { useCallback, useState } from 'react'
import { TASKS } from '../today/tasks'
import { PhotoSlideshow } from './PhotoSlideshow'

const ICON = TASKS.find(({ key }) => key === 'photo')?.icon

/** Number of daily photos; opens the slideshow (wireframe 10d). Hidden without a photo. */
export function PhotosCard({ count }: { count: number }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  if (count === 0) return null

  return (
    <section aria-label="Tagesfoto" className="mt-4 rounded-2xl border border-line bg-white">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Tagesfoto: ${count} ${count === 1 ? 'Foto' : 'Fotos'} seit Day 1, Slideshow ansehen`}
        className="flex min-h-[70px] w-full items-center gap-3.5 rounded-2xl px-3.5 py-3 text-left"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">{ICON}</span>
        <span className="flex min-w-0 grow flex-col gap-0.5">
          <span className="text-base leading-[22px] font-semibold">Tagesfoto</span>
          <span className="text-sm text-muted">
            <span className="font-bold text-ink">
              {count} {count === 1 ? 'Foto' : 'Fotos'}
            </span>{' '}
            seit Day 1
          </span>
        </span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-muted">
          <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>
      {open && <PhotoSlideshow onClose={close} />}
    </section>
  )
}
