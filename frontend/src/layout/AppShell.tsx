import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'

const icon = (path: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {path}
  </svg>
)

const TABS = [
  {
    to: '/',
    label: 'Heute',
    icon: icon(
      <>
        <rect x="4" y="4" width="16" height="16" rx="4" />
        <path d="M8.5 12l2.5 2.5 4.5-5" />
      </>,
    ),
  },
  {
    to: '/friends',
    label: 'Freunde',
    icon: icon(
      <>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M16 14.2a4.5 4.5 0 0 1 4.5 4.8" />
      </>,
    ),
  },
  {
    to: '/account',
    label: 'Account',
    icon: icon(
      <>
        <circle cx="12" cy="8.5" r="3.5" />
        <path d="M5 20a7 7 0 0 1 14 0" />
      </>,
    ),
  },
]

/** Signed-in area with the bottom navigation (Heute / Freunde / Account). */
export function AppShell() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-md pb-24">
      <Outlet />
      <nav aria-label="Hauptnavigation" className="fixed inset-x-0 bottom-0 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid h-[76px] max-w-md grid-cols-3 pb-2">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-xs ${isActive ? 'font-semibold text-ink' : 'font-medium text-muted'}`
              }
            >
              {tab.icon}
              {tab.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
