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

/** Number input with − and + buttons (wireframe 4). */
export function Stepper({ id, value, onChange, step, min, max, unit, unitLabel }: StepperProps) {
  const clamp = (next: number) => Math.min(max, Math.max(min, next))
  const buttonClass = 'size-12 shrink-0 rounded-xl border border-zinc-300 bg-white text-[22px] disabled:opacity-40'

  return (
    <div className="mt-2 flex items-center gap-3">
      <button type="button" className={buttonClass} aria-label={`${step} ${unitLabel} weniger`} disabled={value <= min} onClick={() => onChange(clamp(value - step))}>
        −
      </button>
      <div className="flex h-12 grow items-center justify-center gap-1.5 rounded-xl border border-zinc-300 focus-within:outline-2 focus-within:outline-accent">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          value={String(value)}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, '')
            onChange(digits === '' ? min : clamp(Number(digits)))
          }}
          className="w-16 bg-transparent text-right text-xl font-semibold outline-none"
        />
        <span className="text-base text-muted">{unit}</span>
      </div>
      <button type="button" className={buttonClass} aria-label={`${step} ${unitLabel} mehr`} disabled={value >= max} onClick={() => onChange(clamp(value + step))}>
        +
      </button>
    </div>
  )
}
