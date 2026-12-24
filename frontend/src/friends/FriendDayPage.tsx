import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { Avatar } from '../components/Avatar'
import { ApiError } from '../lib/api'
import { TASK_COUNT } from '../today/entries-api'
import { formatDayMonth } from '../today/format'
import { dayTasks, type DayTask } from '../today/tasks'
import { friendDayQueryKey, FRIENDS_QUERY_KEY, friendsApi, type FriendDay, type FriendsOverview } from './friends-api'

const CHECK = 'M5 12.5l4.5 4.5L19 7.5'

/** What a friend did today (wireframes 8d and 8e): habits with values, the photo only as "Hochgeladen". */
export function FriendDayPage() {
  const { username = '' } = useParams()
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: friendDayQueryKey(username), queryFn: () => friendsApi.day(username), retry: retryUnlessGone })
  const gone = isGone(query.error)
  // After the friendship ended, data from an earlier visit must not stay on screen
  const day = gone ? undefined : query.data
  // The list was usually open before, so the picture does not have to wait
  const known = queryClient.getQueryData<FriendsOverview>(FRIENDS_QUERY_KEY)?.friends.find((friend) => friend.username === username)

  return (
    <main className="px-5 pt-7">
      <Link to="/friends" className="-ml-2 flex h-11 w-fit items-center gap-1 px-2 text-[15px] font-semibold text-accent-ink hover:text-accent-ink-hover">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
        Freunde
      </Link>

      <div className="mx-1 mt-3 flex items-center gap-4">
        <Avatar username={username} url={gone ? null : (day ?? known)?.avatarUrl} size={64} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="text-[26px] leading-8 font-bold tracking-tight break-words">@{username}</h1>
          {day && <span className="text-sm font-medium text-muted">Heute, {formatDayMonth(day.date)}</span>}
        </div>
      </div>

      {query.isPending && (
        <p role="status" className="mt-8 px-1 text-muted">
          Der Tag wird geladen …
        </p>
      )}
      {gone && (
        <p role="alert" className="mt-6 rounded-2xl border border-line bg-card p-4">
          Ihr seid nicht befreundet.
        </p>
      )}
      {query.isError && !gone && !day && (
        <div role="alert" className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-line bg-card p-4">
          <p>Dieser Tag konnte nicht geladen werden.</p>
          <button type="button" onClick={() => void query.refetch()} className="font-semibold text-accent-ink">
            Erneut versuchen
          </button>
        </div>
      )}

      {day && (
        <>
          <Summary day={day} />
          <ul className="mt-3 rounded-2xl border border-line bg-card px-[15px] py-1">
            {dayTasks(day).map((task) => (
              <TaskRow key={task.key} task={task} />
            ))}
          </ul>
          <p className="mx-1 mt-3 text-xs leading-[18px] text-muted">Fotos bleiben privat.</p>
        </>
      )}
    </main>
  )
}

function isGone(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'NOT_FRIENDS'
}

function retryUnlessGone(failureCount: number, error: Error): boolean {
  return !isGone(error) && failureCount < 2
}

function Summary({ day }: { day: FriendDay }) {
  const open = TASK_COUNT - day.completedCount
  const color = day.done ? 'border-accent bg-accent text-white' : day.completedCount > 0 ? 'border-accent-ink text-accent-ink' : 'border-field'
  return (
    <section className="mt-6 flex items-center gap-3 rounded-2xl border border-line bg-card px-[15px] py-[11px]">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full border-2 ${color}`}>
        {day.completedCount > 0 && (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={CHECK} />
          </svg>
        )}
      </span>
      <div>
        <h2 className="text-base leading-[22px] font-bold">{day.done ? 'Tag geschafft!' : `${day.completedCount} von ${TASK_COUNT} erledigt`}</h2>
        <p className="text-sm text-ink-soft">
          {day.done ? `Alle ${TASK_COUNT} Aufgaben erledigt` : open === 1 ? '1 Aufgabe ist noch offen' : `${open} Aufgaben sind noch offen`}
        </p>
      </div>
    </section>
  )
}

function TaskRow({ task }: { task: DayTask }) {
  const value = !task.done ? 'Noch offen' : task.key === 'photo' ? 'Hochgeladen' : task.value
  return (
    <li className="flex min-h-[68px] items-center gap-3.5 border-hair py-2 not-first:border-t">
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] *:size-5 ${task.done ? 'bg-accent-soft text-accent-ink' : 'bg-hair text-ink-soft'}`}
      >
        {task.icon}
      </span>
      <span className="flex min-w-0 grow flex-col break-words">
        <span className="text-base leading-[22px] font-semibold">{task.title}</span>
        <span className="text-sm text-muted">{value}</span>
      </span>
      {task.done ? (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="erledigt">
            <path d={CHECK} />
          </svg>
        </span>
      ) : (
        <span role="img" aria-label="offen" className="size-7 shrink-0 rounded-full border-2 border-field" />
      )}
    </li>
  )
}
