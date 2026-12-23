import { useId, useState, type ReactNode } from 'react'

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
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={`shrink-0 text-muted transition-transform duration-[280ms] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </h3>
      <div
        id={contentId}
        aria-hidden={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-[280ms] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="px-4 pt-0.5 pb-4">{children}</div>
        </div>
      </div>
    </section>
  )
}
