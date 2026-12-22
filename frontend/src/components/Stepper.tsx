type StepperProps = {
  id: string
  value: number
  onChange: (value: number) => void
  step: number
  min: number
  max: number
  unit: string
  /** e.g. "Minuten" for the button labels "5 Minuten weniger" */
  unitLabel: string
}

/** Input for whole numbers with − and + buttons (wireframe 4). */
export function Stepper({ id, value, onChange, step, min, max, unit, unitLabel }: StepperProps) {
  const clamp = (next: number) => Math.min(max, Math.max(min, next))

  return (
    <StepperField
      id={id}
      text={String(value)}
      inputMode="numeric"
      onText={(text) => {
        const digits = text.replace(/\D/g, '')
        onChange(digits === '' ? min : clamp(Number(digits)))
      }}
      unit={unit}
      stepLabel={`${step} ${unitLabel}`}
      onLess={value > min ? () => onChange(clamp(value - step)) : null}
      onMore={value < max ? () => onChange(clamp(value + step)) : null}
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
      <div className="flex h-12 grow items-center justify-center gap-1.5 rounded-xl border border-zinc-300 focus-within:outline-2 focus-within:outline-accent">
        <input
          id={id}
          type="text"
          inputMode={inputMode}
          value={text}
          onChange={(event) => onText(event.target.value)}
          className="w-16 bg-transparent text-right text-xl font-semibold outline-none"
        />
        <span className="text-base text-muted">{unit}</span>
      </div>
      <button type="button" className={buttonClass} aria-label={`${stepLabel} mehr`} disabled={!onMore} onClick={() => onMore?.()}>
        +
      </button>
    </div>
  )
}
