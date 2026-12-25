/** Wording below the score (wireframe "Score G"): from 80 a routine turns into a habit. */
export function scoreLevel(score: number): string {
  if (score >= 80) return 'Im Flow'
  return score >= 50 ? 'Auf Kurs' : 'Im Aufbau'
}

const CENTER = { x: 159, y: 148 }
const RADIUS = 122
/** The scale leaves room for the rounded ends, which reach out to 0 and 100 */
const FROM = 2
const TO = 98

/** Point on the dial: 0 is at the bottom left, 100 at the bottom right, 270 degrees in between. */
function point(value: number, radius: number): string {
  const angle = ((-135 + 2.7 * value) * Math.PI) / 180
  return `${(CENTER.x + radius * Math.sin(angle)).toFixed(2)} ${(CENTER.y - radius * Math.cos(angle)).toFixed(2)}`
}

const arc = (from: number, to: number, radius: number) => `M${point(from, radius)} A${radius} ${radius} 0 0 1 ${point(to, radius)}`

const COLOR_STOPS = [0, 60, 70, 100]

/** Mixes the two neighboring color tokens, so the scale follows the light and dark theme. */
export function scoreColor(value: number): string {
  const upper = COLOR_STOPS.find((stop) => stop > 0 && stop >= value) ?? 100
  const lower = COLOR_STOPS[COLOR_STOPS.indexOf(upper) - 1]
  const share = ((value - lower) / (upper - lower)) * 100
  return `color-mix(in srgb, var(--color-score-${upper}) ${share.toFixed(1)}%, var(--color-score-${lower}))`
}

/** SVG has no gradient along an arc, so the scale is made of short pieces that overlap a little. */
export const SCALE = Array.from({ length: TO - FROM }, (_, i) => {
  const value = FROM + i
  return { path: arc(value, Math.min(TO, value + 1.3), RADIUS), color: scoreColor(value + 0.5) }
})

const endCap = (from: number, to: number) =>
  `${arc(from, to, 134)} L${point(to, 110)} A110 110 0 0 0 ${point(from, 110)} Z`

/** Ends of the scale; their stroke rounds the corners. */
export const END_CAPS = [
  { path: endCap(FROM, FROM + 3), color: scoreColor(FROM) },
  { path: endCap(TO - 3, TO), color: scoreColor(TO) },
]

export const TICKS = Array.from({ length: 33 }, (_, i) => `M${point(FROM + 3 * i, 117)} L${point(FROM + 3 * i, 127)}`).join(' ')

/** Triangle on the scale that points at the score from outside. Near 0 and 100 it stops early, so it stays on the scale. */
export function markerPath(score: number): string {
  const value = Math.min(96, Math.max(4, score))
  return `M${point(value - 1.9, 137)} L${point(value + 1.9, 137)} L${point(value, 114)} Z`
}
