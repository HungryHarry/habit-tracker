/**
 * Ink blot that spreads from a switch over the whole screen (wireframe 11b).
 * Shapes and timing are taken from the wireframe.
 */
type Point = [x: number, y: number]

const STEPS = 24
const DURATION_MS = 1200
/** Distance of the outline from the center, as a share of the size: uneven, so it looks like ink */
const REACH = [1, 0.82, 0.7, 0.95, 1.38, 1.1, 0.74, 0.68, 0.9, 1.2, 0.96, 0.72, 1.02, 1.5, 1.12, 0.7, 0.8, 1.15, 0.88, 0.66, 1.05, 1.32, 0.92, 0.78]
/** Drops around the blot: angle, distance and radius */
const DROPS = [
  [0.7, 1.5, 0.07],
  [1.75, 1.3, 0.1],
  [2.75, 1.62, 0.05],
  [4.1, 1.35, 0.08],
  [5, 1.4, 0.06],
  [5.95, 1.25, 0.09],
]

/** Closed smooth curve through the points (Catmull-Rom as Bézier curves). */
function smoothLoop(points: Point[]): string {
  const at = (i: number) => points[(i + points.length) % points.length]
  const format = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`
  const curves = points.map((from, i) => {
    const before = at(i - 1)
    const to = at(i + 1)
    const after = at(i + 2)
    return `C${format(from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6)} ${format(to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6)} ${format(...to)}`
  })
  return `M${format(...points[0])} ${curves.join(' ')} Z`
}

function ring(x: number, y: number, count: number, start: number, radius: (i: number) => number): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = start + (i / count) * Math.PI * 2
    return [x + Math.cos(angle) * radius(i), y + Math.sin(angle) * radius(i)]
  })
}

/** Outline of the blot; it gets rounder the more it has grown, so nothing is left uncovered at the end. */
function blotPath(x: number, y: number, fullSize: number, grown: number, turn: number): string {
  const size = fullSize * grown
  const even = grown ** 3
  const blot = ring(x, y, REACH.length, turn, (i) => size * (REACH[i] + (1 - REACH[i]) * even))
  const drops = DROPS.map(([angle, distance, radius]) =>
    ring(x + Math.cos(angle + turn) * size * distance, y + Math.sin(angle + turn) * size * distance, 8, 0, () => size * radius),
  )
  return `path("${[blot, ...drops].map(smoothLoop).join(' ')}")`
}

/**
 * Runs `update` and lets the new look spread from `origin`. Without support
 * in the browser, or when the user prefers less motion, it changes at once.
 * `update` has to change the page synchronously.
 */
export function inkWipe(origin: Element, update: () => void): void {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update()
    return
  }
  const box = origin.getBoundingClientRect()
  const x = box.left + box.width / 2
  const y = box.top + box.height / 2
  const size = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.15
  const turn = Math.random() * Math.PI * 2
  const clipPath = Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS
    // A quick splash first, then it runs
    return blotPath(x, y, size, 0.2 * (1 - (1 - t) ** 6) + 0.8 * t ** 2.2, turn)
  })

  document
    .startViewTransition(update)
    .ready.then(() => {
      document.documentElement.animate({ clipPath }, { duration: DURATION_MS, easing: 'linear', fill: 'both', pseudoElement: '::view-transition-new(root)' })
    })
    .catch(() => {
      // Skipped, e.g. in a background tab; the new look is there anyway
    })
}
