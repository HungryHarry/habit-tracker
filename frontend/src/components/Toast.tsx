import { useEffect } from 'react'

const VISIBLE_MS = 4000

/**
 * Short confirmation above the bottom navigation (wireframe 8b); disappears by itself.
 * `raised` keeps it clear of a bar above the navigation (wireframe 13).
 * Stays mounted without a message, so screen readers notice when one appears.
 */
export function Toast({ message, onHide, raised = false }: { message: string | null; onHide: () => void; raised?: boolean }) {
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(onHide, VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [message, onHide])

  return (
    <div
      role="status"
      className={`pointer-events-none fixed inset-x-0 z-10 mx-auto max-w-md px-5 ${
        raised ? 'bottom-[calc(68px+max(8px,env(safe-area-inset-bottom)-12px)+116px)]' : 'bottom-[calc(68px+max(8px,env(safe-area-inset-bottom)-12px)+16px)]'
      }`}
    >
      {message && (
        <p className="flex items-center gap-2.5 rounded-xl bg-ink px-4 py-3 text-sm font-medium text-ground">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
          {message}
        </p>
      )}
    </div>
  )
}
