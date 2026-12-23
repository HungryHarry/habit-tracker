import type { Ref } from 'react'

/** Look of a switch; the button around it carries role and state. */
export function SwitchTrack({ on, locked = false, ref }: { on: boolean; locked?: boolean; ref?: Ref<HTMLSpanElement> }) {
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`flex h-7 w-12 shrink-0 rounded-full p-[3px] transition-colors ${on ? 'bg-accent' : locked ? 'bg-field' : 'bg-zinc-500'}`}
    >
      <span className={`size-[22px] rounded-full bg-white transition-transform motion-reduce:transition-none ${on ? 'translate-x-5' : ''}`} />
    </span>
  )
}
