type StepperProps = {
  id: string
  /** `null` while the field is empty */
  value: number | null
  onChange: (value: number | null) => void
  step: number
  min: number
  max: number
  unit: string
  /** e.g. "Minuten" for the button labels "5 Minuten weniger" */
  unitLabel: string
}

/**
 * Input for whole numbers with − and + buttons (wireframe 4). The text can be
 * cleared and may be below `min` while typing, so check the value before saving.
 */
export function Stepper({ id, value, onChange, step, min, max, unit, unitLabel }: StepperProps) {
  const clamp = (next: number) => Math.min(max, Math.max(min, next))
  const current = value ?? 0

  return (
    <StepperField
      id={id}
      text={value === null ? '' : String(value)}
      inputMode="numeric"
      onText={(text) => {
        const digits = text.replace(/\D/g, '')
        onChange(digits === '' ? null : Math.min(max, Number(digits)))
      }}
      unit={unit}
      stepLabel={`${step} ${unitLabel}`}
      onLess={current > min ? () => onChange(clamp(current - step)) : null}
      onMore={current < max ? () => onChange(clamp(current + step)) : null}
    />
  )
}

type StepperFieldProps = {
  id: string
  text: string
  inputMode: 'numeric' | 'decimal'
  onText: (text: string) => void
  unit: string
  /** e.g. "5 Minuten" for the button labels "5 Minuten weniger" and "5 Minuten mehr" */
  stepLabel: string
  /** `null` disables the button */
  onLess: (() => void) | null
  onMore: (() => void) | null
}

/** Look of every stepper; what the text means is up to the caller. */
export function StepperField({ id, text, inputMode, onText, unit, stepLabel, onLess, onMore }: StepperFieldProps) {
  const buttonClass = 'size-12 shrink-0 rounded-xl border border-zinc-300 bg-white text-[22px] disabled:opacity-40'

  return (
    <div className="mt-2 flex items-center gap-3">
      <button type="button" className={buttonClass} aria-label={`${stepLabel} weniger`} disabled={!onLess} onClick={() => onLess?.()}>
        −
      </button>
      <div className="flex h-12 min-w-0 grow items-center justify-center gap-1.5 rounded-xl border border-zinc-300 focus-within:outline-2 focus-within:outline-accent">
        <input
          id={id}
          type="text"
          inputMode={inputMode}
          value={text}
          onChange={(event) => onText(event.target.value)}
          className="w-16 bg-transparent text-right text-xl font-semibold outline-none"
        />
        <span className="min-w-0 truncate text-base text-muted">{unit}</span>
      </div>
      <button type="button" className={buttonClass} aria-label={`${stepLabel} mehr`} disabled={!onMore} onClick={() => onMore?.()}>
        +
      </button>
    </div>
  )
}
