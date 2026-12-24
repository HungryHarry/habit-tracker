import type { ReactNode } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { TabBubble } from './TabBubble'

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
    to: '/stats',
    label: 'Stats',
    icon: icon(
      <>
        <path d="M5 20v-8" />
        <path d="M12 20V5" />
        <path d="M19 20v-5" />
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

/**
 * Signed-in area with the bottom navigation (Heute / Freunde / Stats / Account).
 *
 * The bar is 68px (wireframe: 76px incl. 8px padding) plus a bottom inset: on iPhones the home indicator only needs
 * part of the 34px safe area, so 12px of it are given back (at least 8px stay).
 * The page reserves the same height plus 24px, so nothing ends up behind the bar.
 * Keep the two classes below in sync.
 */
export function AppShell() {
  const { pathname } = useLocation()
  // Past days belong to "Heute", sub pages of the account to "Account"
  const activeIndex = TABS.findIndex((tab) => (tab.to === '/' ? pathname === '/' || pathname.startsWith('/day/') : pathname.startsWith(tab.to)))
  return (
    <div className="mx-auto min-h-dvh w-full max-w-md pb-[calc(68px+max(8px,env(safe-area-inset-bottom)-12px)+24px)]">
      <Outlet />
      <nav aria-label="Hauptnavigation" className="fixed inset-x-0 bottom-0 border-t border-line bg-card pb-[max(8px,env(safe-area-inset-bottom)-12px)]">
        <div className="relative mx-auto grid h-[68px] max-w-md grid-cols-4">
          {activeIndex >= 0 && <TabBubble index={activeIndex} count={TABS.length} />}
          {TABS.map((tab, i) => {
            const active = i === activeIndex
            return (
              <Link
                key={tab.to}
                to={tab.to}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 text-xs transition-colors duration-240 ease-out motion-reduce:transition-none ${active ? 'font-semibold text-accent-ink-hover' : 'font-medium text-muted'}`}
              >
                {tab.icon}
                {tab.label}
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
