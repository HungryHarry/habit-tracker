import { useEffect, useEffectEvent } from 'react'

/** How far the finger has to move sideways, in px */
const MIN_DISTANCE = 60
/** Slower movements are something else, e.g. selecting text */
const MAX_DURATION_MS = 600
/** The browser's own back gesture starts at the edge of the screen */
const EDGE = 24

/**
 * Calls back when one finger swipes sideways anywhere on the page. Scrolling,
 * pinching, a zoomed page and open dialogs are left alone.
 */
export function useSwipe({ onSwipeLeft, onSwipeRight }: { onSwipeLeft?: () => void; onSwipeRight?: () => void }) {
  const swipe = useEffectEvent((distance: number) => (distance < 0 ? onSwipeLeft : onSwipeRight)?.())

  useEffect(() => {
    let start: { x: number; y: number; time: number } | null = null

    function onStart(event: TouchEvent) {
      const { clientX: x, clientY: y } = event.touches[0]
      const atEdge = x < EDGE || x > window.innerWidth - EDGE
      const zoomed = (window.visualViewport?.scale ?? 1) > 1.01
      const blocked = event.touches.length > 1 || atEdge || zoomed || document.querySelector('[aria-modal="true"]')
      start = blocked ? null : { x, y, time: event.timeStamp }
    }

    function onEnd(event: TouchEvent) {
      if (!start) return
      const { clientX, clientY } = event.changedTouches[0]
      const dx = clientX - start.x
      const dy = clientY - start.y
      const quick = event.timeStamp - start.time <= MAX_DURATION_MS
      start = null
      if (quick && Math.abs(dx) >= MIN_DISTANCE && Math.abs(dx) > 2 * Math.abs(dy)) swipe(dx)
    }

    // The browser took over, e.g. for scrolling
    function onCancel() {
      start = null
    }

    document.addEventListener('touchstart', onStart, { passive: true })
    document.addEventListener('touchend', onEnd, { passive: true })
    document.addEventListener('touchcancel', onCancel, { passive: true })
    return () => {
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onCancel)
    }
  }, [])
}
