import type { ReactNode } from 'react'

type AuthLayoutProps = {
  /** "bottom" places the content low on the screen, close to the thumb (login). */
  align?: 'top' | 'bottom'
  title: string
  intro: string
  children: ReactNode
  footer: ReactNode
  top?: ReactNode
}

/** Frame of the login and registration screens (wireframes 1 and 2). */
export function AuthLayout({ align = 'top', title, intro, children, footer, top }: AuthLayoutProps) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-7 pt-16 pb-10">
      {align === 'bottom' && <div className="grow" />}
      {top ?? (
        <div aria-hidden="true" className="flex size-12 items-center justify-center rounded-[14px] bg-ink">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>
      )}
      <h1 className="mt-7 text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-3 text-base text-muted">{intro}</p>
      <div className="mt-10">{children}</div>
      {align === 'top' && <div className="grow" />}
      <p className="mt-10 text-center text-[15px] text-muted">{footer}</p>
    </main>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-danger">
      {message}
    </p>
  )
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-2 h-13 rounded-[14px] bg-accent text-base font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
    >
      {pending ? 'Bitte warten …' : children}
    </button>
  )
}
