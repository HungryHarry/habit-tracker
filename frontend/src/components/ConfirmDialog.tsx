import { useId, useRef, type ReactNode } from 'react'
import { useModal } from './use-modal'

type ConfirmDialogProps = {
  title: string
  description?: ReactNode
  icon?: ReactNode
  onCancel: () => void
  children: ReactNode
}

/** Centered alert dialog for destructive actions (wireframe 8). */
export function ConfirmDialog({ title, description, icon, onCancel, children }: ConfirmDialogProps) {
  const titleId = useId()
  const textId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  // With a `data-cancel` button the focus starts there, so Enter does not confirm by accident
  useModal(panelRef, 'input, button:not(:has(~ [data-cancel]))', onCancel)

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
        {icon}
        <h2 id={titleId} className="text-xl font-bold">
          {title}
        </h2>
        {description && (
          <div id={textId} className="flex flex-col gap-2.5 text-[15px] leading-[22px] text-muted">
            {description}
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
