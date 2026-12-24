import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { Avatar } from '../components/Avatar'
import type { DayView } from './entries-api'
import { addDays, dayPath, dayTitle, formatDay } from './format'
import { useSwipe } from './use-swipe'

/** Date, "TAG n" title, arrows to the previous / next day and the avatar. Swiping does the same as the arrows. */
export function DayHeader({ day }: { day: DayView | undefined }) {
  const { user } = useAuth()
  const navigate = useNavigate()

  const hasPrevious = day !== undefined && day.dayNumber > 1
  const hasNext = day !== undefined && !day.isToday
  // The day page sends "today" on to "/"
  const goTo = (amount: number) => day && void navigate(dayPath(addDays(day.date, amount)))
  const goBack = () => goTo(-1)
  const goForward = () => goTo(1)

  useSwipe({ onSwipeRight: hasPrevious ? goBack : undefined, onSwipeLeft: hasNext ? goForward : undefined })

  return (
    <header className="flex items-start justify-between gap-2 px-1">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-medium text-muted">{day ? formatDay(day.date) : '\u00a0'}</span>
        {day ? (
          <h1 aria-label={dayTitle(day.dayNumber, day.isToday)} className="flex items-center gap-2 text-3xl font-bold tracking-tight whitespace-nowrap">
            TAG {day.dayNumber}
            {day.isToday && (
              <span className="rounded-full bg-accent-soft px-2.5 text-sm leading-7 font-semibold tracking-normal text-accent-ink-hover">Heute</span>
            )}
          </h1>
        ) : (
          <h1 className="text-3xl font-bold">{'\u00a0'}</h1>
        )}
      </div>
      <div className="flex shrink-0 items-center">
        {day && (
          <>
            <ArrowButton label="Vorheriger Tag" disabled={!hasPrevious} onClick={goBack} path="M15 18l-6-6 6-6" />
            <ArrowButton label="Nächster Tag" disabled={!hasNext} onClick={goForward} path="M9 6l6 6-6 6" />
          </>
        )}
        <Link to="/account" aria-label={`Account von ${user?.username ?? ''}`} className="ml-1 rounded-full">
          {user && <Avatar username={user.username} url={user.avatarUrl} size={44} />}
        </Link>
      </div>
    </header>
  )
}

function ArrowButton({ label, disabled, onClick, path }: { label: string; disabled: boolean; onClick: () => void; path: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-11 items-center justify-center rounded-full text-ink disabled:text-field"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={path} />
      </svg>
    </button>
  )
}
