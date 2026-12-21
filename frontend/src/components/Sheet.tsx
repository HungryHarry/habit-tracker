import { useEffect, useId, useRef, type ReactNode } from 'react'

type SheetProps = {
  title: string
  onClose: () => void
  children: ReactNode
}

/** Bottom sheet dialog (wireframe 4). Closes with Escape or a tap on the backdrop. */
export function Sheet({ title, onClose, children }: SheetProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panelRef.current?.querySelector<HTMLElement>('input, button:not([aria-label="Schließen"])')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center">
      <div aria-hidden="true" className="absolute inset-0 bg-zinc-900/40" onClick={onClose} />
      {/* `*:shrink-0`: when the content is taller than the sheet it scrolls instead of squeezing buttons */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[90dvh] w-full max-w-md flex-col overflow-y-auto *:shrink-0 rounded-t-3xl bg-white px-6 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom))]"
      >
        <div aria-hidden="true" className="h-1 w-10 self-center rounded-full bg-zinc-300" />
        <div className="mt-4 flex items-center justify-between">
          <h2 id={titleId} className="text-[22px] leading-7 font-bold">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Schließen" className="-mr-2.5 flex size-11 items-center justify-center text-muted">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
