import { useState } from 'react'

/** The edge in front moves fast, the one behind follows and overshoots, so the bubble stretches */
const LEAD = '240ms cubic-bezier(0.3, 0, 0.2, 1)'
const TRAIL = '500ms cubic-bezier(0.5, 0, 0.2, 1.15)'

/**
 * Bubble behind the active tab that glides over when the tab changes
 * (wireframe "Navigation Bubble"). Needs a positioned parent with `count` equal columns.
 */
export function TabBubble({ index, count }: { index: number; count: number }) {
  const [move, setMove] = useState({ index, toRight: true, count: 0 })
  if (move.index !== index) setMove({ index, toRight: index > move.index, count: move.count + 1 })

  const column = 100 / count
  return (
    <div
      aria-hidden="true"
      data-tab-bubble={index}
      className="pointer-events-none absolute top-1.5 h-[55px] rounded-3xl bg-accent-soft motion-reduce:animate-none! motion-reduce:transition-none!"
      style={{
        left: `calc(${index * column}% + 8px)`,
        right: `calc(${(count - 1 - index) * column}% + 8px)`,
        transition: `left ${move.toRight ? TRAIL : LEAD}, right ${move.toRight ? LEAD : TRAIL}`,
        // Two equal animations in turn: a new name starts it again
        animation: move.count ? `${move.count % 2 ? 'bubble-a' : 'bubble-b'} 500ms ease-out` : undefined,
      }}
    />
  )
}
