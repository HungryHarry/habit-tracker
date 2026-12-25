import { useId, useState, type ReactNode } from 'react'
import { Chevron, Collapsible } from './Collapsible'

export const CATEGORY_CARD = 'rounded-2xl border border-line bg-card'
export const CATEGORY_BUTTON = 'flex min-h-[70px] w-full items-center gap-3.5 rounded-2xl px-3.5 py-3 text-left'

/** Icon, name and result of a category, the same for all cards. */
export function CategoryHeader({ icon, name, result, since }: { icon: ReactNode; name: string; result: string; since: string }) {
  return (
    <>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">{icon}</span>
      <span className="flex min-w-0 grow flex-col gap-0.5 break-words">
        <span className="text-base leading-[22px] font-semibold">{name}</span>
        <span className="text-sm text-muted">
          <span className="font-bold text-ink">{result}</span> {since}
        </span>
      </span>
    </>
  )
}

type Props = { icon: ReactNode; name: string; result: string; since: string; children: ReactNode }

/** Category of the stats tab; the chevron opens its chart, closed at first (wireframe 10d). */
export function CategoryCard({ children, name, ...header }: Props) {
  const [open, setOpen] = useState(false)
  const contentId = useId()
  return (
    <section aria-label={name} className={CATEGORY_CARD}>
      <h3>
        <button type="button" aria-label={`${name}: ${header.result} ${header.since}`} aria-expanded={open} aria-controls={contentId} onClick={() => setOpen((value) => !value)} className={CATEGORY_BUTTON}>
          <CategoryHeader name={name} {...header} />
          <Chevron open={open} />
        </button>
      </h3>
      <Collapsible id={contentId} open={open}>
        <div className="px-4 pt-0.5 pb-4">{children}</div>
      </Collapsible>
    </section>
  )
}
