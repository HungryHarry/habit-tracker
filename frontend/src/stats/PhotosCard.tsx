import { useCallback, useState } from 'react'
import { habitIcon } from '../today/tasks'
import { CATEGORY_BUTTON, CATEGORY_CARD, CategoryHeader } from './CategoryCard'
import { PhotoSlideshow } from './PhotoSlideshow'

/** Number of daily photos; opens the slideshow instead of a chart (wireframe 10d). Hidden without a photo. */
export function PhotosCard({ count }: { count: number }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  if (count === 0) return null

  const result = `${count} ${count === 1 ? 'Foto' : 'Fotos'}`
  return (
    <section aria-label="Tagesfoto" className={CATEGORY_CARD}>
      <h3>
        <button type="button" onClick={() => setOpen(true)} aria-label={`Tagesfoto: ${result} seit Tag 1, Slideshow ansehen`} className={CATEGORY_BUTTON}>
          <CategoryHeader icon={habitIcon('photo')} name="Tagesfoto" result={result} since="seit Tag 1" />
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="-mr-px shrink-0 text-muted">
            <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>
      </h3>
      {open && <PhotoSlideshow onClose={close} />}
    </section>
  )
}
