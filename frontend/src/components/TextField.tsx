import { useId, type InputHTMLAttributes } from 'react'

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  hint?: string
}

export function TextField({ label, hint, ...inputProps }: TextFieldProps) {
  const hintId = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {label}
        <input
        {...inputProps}
        aria-describedby={hint ? hintId : undefined}
        className="h-12 rounded-xl border border-zinc-300 bg-white px-3.5 text-base font-normal text-ink outline-none focus:outline-2 focus:outline-offset-1 focus:outline-accent"
        />
      </label>
      {hint && (
        <span id={hintId} className="text-[13px] leading-5 font-normal text-muted">
          {hint}
        </span>
      )}
    </div>
  )
}
