import { parseDecimal } from './format'

export const MIN_WEIGHT_KG = 20
export const MAX_WEIGHT_KG = 400
const STEP_KG = 0.1

const formatter = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 2 })

/** 78 → "78,0", 78.45 → "78,45" */
export const weightText = (kg: number) => formatter.format(kg)

/**
 * The typed weight, one step of 0.1 kg up (1) or down (-1), within the limits.
 * Text that is not a number falls back to `fallback`.
 */
export function stepWeight(text: string, direction: 1 | -1, fallback: number): string {
  const kg = parseDecimal(text) ?? fallback
  // Rounded to the 2 decimals the backend accepts, so no floating point rest is left
  const next = Math.round((kg + direction * STEP_KG) * 100) / 100
  return weightText(Math.min(MAX_WEIGHT_KG, Math.max(MIN_WEIGHT_KG, next)))
}
