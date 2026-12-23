import type { ReactNode } from 'react'
import { isDark } from '../theme/theme'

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
        <img src={isDark() ? '/logo-dark.svg' : '/logo.svg'} alt="Vanarun" width="592" height="124" className="h-auto w-72" />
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
    <p role="alert" className="rounded-xl border border-danger-line bg-danger-soft px-3.5 py-3 text-sm text-danger-ink">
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
