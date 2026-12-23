import { useEffect, type RefObject } from 'react'

/**
 * Shared behaviour of dialogs and sheets: focuses the first element matching
 * `focusSelector`, closes with Escape and gives the focus back afterwards.
 */
export function useModal(panelRef: RefObject<HTMLElement | null>, focusSelector: string, onClose: () => void) {
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panelRef.current?.querySelector<HTMLElement>(focusSelector)?.focus()
    return () => previous?.focus()
  }, [panelRef, focusSelector])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
}
