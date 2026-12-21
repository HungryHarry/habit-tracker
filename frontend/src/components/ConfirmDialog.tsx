import { useEffect, useId, useRef, type ReactNode } from 'react'

type ConfirmDialogProps = {
  title: string
  description?: string
  onCancel: () => void
  children: ReactNode
}

/** Centered alert dialog for destructive actions (wireframe 8). */
export function ConfirmDialog({ title, description, onCancel, children }: ConfirmDialogProps) {
  const titleId = useId()
  const textId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panelRef.current?.querySelector<HTMLElement>('input, button')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [onCancel])

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-900/45 p-6">
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? textId : undefined}
        className="flex w-full max-w-sm flex-col gap-3 rounded-[20px] bg-white p-6"
      >
        <h2 id={titleId} className="text-xl font-bold">
          {title}
        </h2>
        {description && (
          <p id={textId} className="text-[15px] leading-[22px] text-muted">
            {description}
          </p>
        )}
        {children}
      </div>
    </div>
  )
}
