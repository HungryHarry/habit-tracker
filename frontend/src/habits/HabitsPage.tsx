import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { authErrorMessage } from '../auth/error-messages'
import { FormError } from '../components/AuthLayout'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Toast } from '../components/Toast'
import { clearSnapshotEntries } from '../lib/snapshot'
import { ENTRIES_QUERY_KEY, TASK_COUNT } from '../today/entries-api'
import { AddHabitSheet, HabitMenuSheet } from './HabitSheets'
import { HABITS_QUERY_KEY, habitsApi, type Habit, type HabitsView } from './habits-api'

type Dialog = { kind: 'add' } | { kind: 'menu'; habit: Habit } | { kind: 'warn' } | null

/** Choose the 5 daily habits and manage own ones (wireframes 13 to 13g). */
export function HabitsPage() {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: HABITS_QUERY_KEY, queryFn: habitsApi.list })
  /** Ticked habits that are not applied yet; null while nothing was touched */
  const [draft, setDraft] = useState<string[] | null>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [toast, setToast] = useState<string | null>(null)
  const hideToast = useCallback(() => setToast(null), [])
  const closeDialog = useCallback(() => setDialog(null), [])

  const habits = query.data?.habits ?? []
  const current = habits.filter((habit) => habit.selected).map((habit) => habit.key)
  const ticked = draft ?? current
  const added = ticked.filter((key) => !current.includes(key))
  const removed = habits.filter((habit) => habit.selected && !ticked.includes(habit.key))
  const changed = added.length > 0 || removed.length > 0
  const ownCount = habits.filter((habit) => habit.own).length
  const ownFull = ownCount >= (query.data?.maxOwn ?? 0)

  async function store(view: HabitsView) {
    // A list still on its way may be older than this change
    await queryClient.cancelQueries({ queryKey: HABITS_QUERY_KEY })
    queryClient.setQueryData<HabitsView>(HABITS_QUERY_KEY, view)
  }

  const apply = useMutation({
    mutationFn: () => habitsApi.select(ticked),
    onSuccess: async (view) => {
      await store(view)
      // Today's list, past values and the stats are outdated now
      queryClient.removeQueries({ queryKey: ENTRIES_QUERY_KEY })
      clearSnapshotEntries()
      setDraft(null)
      setDialog(null)
      setToast('Deine Habits wurden aktualisiert')
    },
  })

  function toggle(key: string) {
    setToast(null)
    setDraft(ticked.includes(key) ? ticked.filter((other) => other !== key) : [...ticked, key])
  }

  function open(next: Dialog) {
    setToast(null)
    apply.reset()
    setDialog(next)
  }

  return (
    <main className="px-5 pt-4 pb-28">
      <Link to="/account" className="-ml-2 inline-flex h-11 items-center gap-1 px-2 text-[15px] font-semibold text-accent-ink">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
        Account
      </Link>
      <h1 className="mx-1 mt-1 text-3xl font-bold tracking-tight">Five Habits</h1>
      <p className="mx-1 mt-1.5 text-[15px] leading-[22px] text-muted">Wähle die 5 Habits, die du jeden Tag trackst.</p>

      {query.isPending && (
        <p role="status" className="mt-8 px-1 text-muted">
          Deine Habits werden geladen …
        </p>
      )}
      {query.isError && !query.data && (
        <div role="alert" className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-line bg-card p-4">
          <p>Deine Habits konnten nicht geladen werden.</p>
          <button type="button" onClick={() => void query.refetch()} className="font-semibold text-accent-ink">
            Erneut versuchen
          </button>
        </div>
      )}

      {query.data && (
        <>
          <div className="mx-1 mt-5 mb-2.5 flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-muted">Deine Habits</h2>
            <span className={`text-[13px] font-semibold ${ticked.length === TASK_COUNT ? 'text-accent-ink' : 'text-muted'}`}>
              {ticked.length} von {TASK_COUNT} ausgewählt
            </span>
          </div>
          <div className="flex flex-col rounded-2xl border border-line bg-card px-4">
            <ul>
              {habits.map((habit) => (
                <HabitRow
                  key={habit.key}
                  habit={habit}
                  ticked={ticked.includes(habit.key)}
                  onToggle={() => toggle(habit.key)}
                  onMenu={() => open({ kind: 'menu', habit })}
                />
              ))}
            </ul>
            <button
              type="button"
              disabled={ownFull}
              onClick={() => open({ kind: 'add' })}
              className="flex h-14 items-center gap-3.5 text-left text-[15px] font-semibold text-accent-ink disabled:text-zinc-400"
            >
              <span aria-hidden="true" className="flex size-6 items-center justify-center rounded-[7px] border-2 border-dashed border-current">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </span>
              <span className="grow">Habit ergänzen</span>
              <span className="text-[13px] font-medium text-muted">
                {ownCount} von {query.data.maxOwn} eigenen
              </span>
            </button>
          </div>
          {ownFull && (
            <p className="mx-1 mt-2.5 text-[13px] leading-[18px] text-muted">
              Du hast {query.data.maxOwn} eigene Habits. Lösche eins, um ein neues anzulegen.
            </p>
          )}

          <ApplyBar count={ticked.length} changed={changed} onApply={() => open({ kind: 'warn' })} />
        </>
      )}

      {dialog?.kind === 'warn' && (
        <ChangeWarning
          removed={removed}
          pending={apply.isPending}
          error={apply.isError ? authErrorMessage(apply.error) : null}
          onConfirm={() => apply.mutate()}
          onCancel={closeDialog}
        />
      )}
      {dialog?.kind === 'add' && (
        <AddHabitSheet
          onClose={closeDialog}
          onSaved={async (view) => {
            const known = new Set(habits.map((habit) => habit.key))
            const created = view.habits.find((habit) => !known.has(habit.key))
            await store(view)
            // Still room for it: the new habit is what they want to track
            if (created && ticked.length < TASK_COUNT) setDraft([...ticked, created.key])
            setDialog(null)
          }}
        />
      )}
      {dialog?.kind === 'menu' && (
        <HabitMenuSheet
          habit={dialog.habit}
          onClose={closeDialog}
          onDeleted={async (view) => {
            await store(view)
            if (draft) setDraft(draft.filter((key) => key !== dialog.habit.key))
            setDialog(null)
            setToast(`„${dialog.habit.name}“ wurde gelöscht`)
          }}
        />
      )}
      <Toast message={toast} onHide={hideToast} raised />
    </main>
  )
}

function HabitRow({ habit, ticked, onToggle, onMenu }: { habit: Habit; ticked: boolean; onToggle: () => void; onMenu: () => void }) {
  return (
    <li className="flex items-center border-b border-hair">
      <button
        type="button"
        role="checkbox"
        aria-checked={ticked}
        aria-label={habit.name}
        onClick={onToggle}
        className="flex min-h-14 min-w-0 grow items-center gap-3.5 py-2 text-left"
      >
        <span
          aria-hidden="true"
          className={`flex size-6 shrink-0 items-center justify-center rounded-[7px] ${ticked ? 'bg-accent' : 'border-2 border-zinc-400 bg-card'}`}
        >
          {ticked && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          )}
        </span>
        <span className="flex min-w-0 grow flex-col">
          <span className="text-[15px] leading-5 font-semibold break-words">{habit.name}</span>
          <span className="text-[13px] leading-[18px] text-muted">
            Einheit: {habit.unit}
            {habit.own && ' · Eigenes Habit'}
          </span>
        </span>
      </button>
      {habit.own && (
        <button type="button" onClick={onMenu} aria-label={`Optionen für ${habit.name}`} className="-mr-3 flex size-11 shrink-0 items-center justify-center text-muted">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="19" cy="12" r="1.8" />
          </svg>
        </button>
      )}
    </li>
  )
}

/** Stays above the bottom navigation while the list scrolls; keep the offset in sync with AppShell. */
function ApplyBar({ count, changed, onApply }: { count: number; changed: boolean; onApply: () => void }) {
  const wrongCount = count !== TASK_COUNT
  const hint = wrongCount ? `Wähle ${TASK_COUNT} Habits aus` : changed ? null : 'Du hast noch nichts geändert'
  return (
    <div className="fixed inset-x-0 bottom-[calc(68px+max(8px,env(safe-area-inset-bottom)-12px))] border-t border-line bg-ground">
      <div className="mx-auto flex max-w-md flex-col gap-2 px-5 pt-2.5 pb-3">
        <p id="apply-hint" role="status" className={`flex items-center gap-1.5 text-[13px] leading-[18px] font-medium ${hint ? '' : 'hidden'} ${wrongCount ? 'text-danger-ink' : 'text-muted'}`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7.5v5.5" />
            <path d="M12 16.5h.01" />
          </svg>
          {hint}
        </p>
        <button
          type="button"
          disabled={hint !== null}
          aria-describedby="apply-hint"
          onClick={onApply}
          className="h-13 rounded-[14px] bg-accent text-base font-semibold text-white hover:bg-accent-hover disabled:bg-fill disabled:text-subtle"
        >
          Auswahl übernehmen
        </button>
      </div>
    </div>
  )
}

type ChangeWarningProps = {
  removed: Habit[]
  pending: boolean
  error: string | null
  onConfirm: () => void
  onCancel: () => void
}

/** Wireframe 13e. Daily photos are the only values that survive, so they are not listed as lost. */
function ChangeWarning({ removed, pending, error, onConfirm, onCancel }: ChangeWarningProps) {
  const lost = removed.filter((habit) => habit.key !== 'photo')
  const photosKept = removed.length > lost.length
  return (
    <ConfirmDialog
      title="Habits wirklich ändern?"
      icon={
        lost.length > 0 && (
          <div aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-danger-soft text-danger-ink">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 4l9 16H3z" />
              <path d="M12 10v4" />
              <path d="M12 17h.01" />
            </svg>
          </div>
        )
      }
      description={
        <>
          {lost.length > 0 && (
            <>
              <p>Für diese abgewählten Habits gehen alle bisherigen Statistiken verloren:</p>
              <ul className="list-disc pl-5 font-semibold text-ink">
                {lost.map((habit) => (
                  <li key={habit.key}>{habit.name}</li>
                ))}
              </ul>
              <p>Das lässt sich nicht rückgängig machen.</p>
            </>
          )}
          {photosKept && <p>Deine bisherigen Tagesfotos bleiben erhalten.</p>}
        </>
      }
      onCancel={onCancel}
    >
      <FormError message={error} />
      <button
        type="button"
        disabled={pending}
        onClick={onConfirm}
        className={`mt-2 h-12 rounded-xl text-[15px] font-semibold text-white disabled:opacity-60 ${lost.length > 0 ? 'bg-danger' : 'bg-accent'}`}
      >
        {pending ? 'Wird geändert …' : lost.length > 0 ? 'Ändern und Statistiken löschen' : 'Habits ändern'}
      </button>
      <button type="button" data-cancel onClick={onCancel} className="h-12 rounded-xl border border-field bg-card text-[15px] font-semibold">
        Abbrechen
      </button>
    </ConfirmDialog>
  )
}
