import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Avatar } from '../components/Avatar'
import { FormError } from '../components/AuthLayout'
import { Toast } from '../components/Toast'
import { FRIENDS_QUERY_KEY, friendsApi, MIN_SEARCH_LENGTH, type Friend, type Relation, type SearchResult } from './friends-api'
import { FriendPhoto } from './FriendPhoto'
import { RemoveFriendSheet } from './RemoveFriendSheet'

/** Friends tab (wireframes 8–8c and 9; details of a friend: FriendDayPage): search, requests, today's progress, enlarging pictures and removing friends. */
export function FriendsPage() {
  const [term, setTerm] = useState('')
  const [query, setQuery] = useState('')
  const [hint, setHint] = useState<string | null>(null)

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleaned = term.trim().toLowerCase()
    if (cleaned.length < MIN_SEARCH_LENGTH) {
      setHint(`Bitte gib mindestens ${MIN_SEARCH_LENGTH} Zeichen ein.`)
      return
    }
    if (!/^[a-z0-9._]+$/.test(cleaned)) {
      setHint('Nutzernamen bestehen nur aus a–z, Ziffern, Punkt und Unterstrich.')
      return
    }
    setHint(null)
    setQuery(cleaned)
  }

  function clearSearch() {
    setTerm('')
    setQuery('')
    setHint(null)
  }

  return (
    <main className="px-5 pt-7">
      <h1 className="mx-1 text-3xl font-bold tracking-tight">Freunde</h1>

      <form onSubmit={handleSearch} role="search" className="mt-4 flex flex-col">
        <label htmlFor="friend-search" className="mx-1 mb-1.5 text-sm font-medium">
          Freund hinzufügen
        </label>
        <div className="flex gap-2">
          <input
            id="friend-search"
            type="search"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder={`Nutzername, mind. ${MIN_SEARCH_LENGTH} Zeichen`}
            autoCapitalize="none"
            autoComplete="off"
            className="h-12 min-w-0 grow rounded-xl border border-field bg-card px-3.5 text-base outline-none focus:outline-2 focus:outline-accent-ink"
          />
          <button type="submit" className="h-12 rounded-xl bg-accent px-[18px] text-[15px] font-semibold text-white hover:bg-accent-hover">
            Suchen
          </button>
        </div>
        {hint && <p className="mx-1 mt-2 text-sm text-danger-ink">{hint}</p>}
      </form>

      {query ? <SearchResults query={query} onClear={clearSearch} /> : <FriendsOverviewSection />}
    </main>
  )
}

function SearchResults({ query, onClear }: { query: string; onClear: () => void }) {
  const queryClient = useQueryClient()
  const search = useQuery({ queryKey: ['user-search', query], queryFn: () => friendsApi.search(query) })

  const request = useMutation({
    mutationFn: friendsApi.request,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['user-search'] })
      void queryClient.invalidateQueries({ queryKey: FRIENDS_QUERY_KEY })
    },
  })

  const results = search.data
  const nothingFound = results && !results.exact && results.similar.length === 0

  return (
    <section aria-label="Suchergebnisse">
      <div className="mx-1 mt-5 mb-2.5 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-muted">Ergebnisse für „{query}“</h2>
        <button type="button" onClick={onClear} className="-mr-2 h-11 px-2 text-sm font-semibold text-accent-ink">
          Abbrechen
        </button>
      </div>

      {search.isPending && <p role="status" className="mx-1 text-muted">Suche läuft …</p>}
      {search.isError && <FormError message="Die Suche hat nicht geklappt. Bitte versuche es noch einmal." />}
      {request.isError && <FormError message="Die Anfrage konnte nicht gesendet werden." />}

      {results?.exact && (
        <>
          <span className="mx-1 mb-2 block text-[13px] font-medium text-muted">Genauer Treffer</span>
          <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-card p-3.5">
            <Avatar username={results.exact.username} url={results.exact.avatarUrl} size={64} />
            <span className="grow text-[17px] font-semibold">@{results.exact.username}</span>
            <RequestButton result={results.exact} pending={request.isPending} onRequest={(name) => request.mutate(name)} />
          </div>
        </>
      )}

      {results && results.similar.length > 0 && (
        <>
          <span className="mx-1 mt-[18px] mb-2 block text-[13px] font-medium text-muted">Ähnliche Treffer</span>
          <ul className="flex flex-col rounded-2xl border border-line bg-card px-3.5 py-1">
            {results.similar.map((result, index) => (
              <li key={result.username} className={`flex h-[60px] items-center gap-3 ${index > 0 ? 'border-t border-hair' : ''}`}>
                <Avatar username={result.username} url={result.avatarUrl} size={36} muted />
                <span className="grow text-[15px] font-medium">@{result.username}</span>
                <RequestButton result={result} pending={request.isPending} onRequest={(name) => request.mutate(name)} />
              </li>
            ))}
          </ul>
        </>
      )}

      {nothingFound && (
        <p className="mx-1 mt-2 text-[15px] text-muted">Niemand gefunden. Prüfe die Schreibweise des Nutzernamens.</p>
      )}
    </section>
  )
}

const BUTTON_LABELS: Record<Relation, string> = {
  none: 'Anfragen',
  incoming: 'Annehmen',
  requested: 'Angefragt',
  friend: 'Befreundet',
}

function RequestButton({ result, pending, onRequest }: { result: SearchResult; pending: boolean; onRequest: (username: string) => void }) {
  const actionable = result.relation === 'none' || result.relation === 'incoming'
  return (
    <button
      type="button"
      disabled={!actionable || pending}
      onClick={() => onRequest(result.username)}
      aria-label={actionable ? `${BUTTON_LABELS[result.relation]}: @${result.username}` : undefined}
      className={`h-10 shrink-0 rounded-[10px] px-3.5 text-sm font-semibold ${
        actionable ? 'bg-ink text-ground disabled:opacity-60' : 'bg-hair text-muted'
      }`}
    >
      {BUTTON_LABELS[result.relation]}
    </button>
  )
}

function FriendsOverviewSection() {
  const queryClient = useQueryClient()
  const [removing, setRemoving] = useState<Friend | null>(null)
  const [viewing, setViewing] = useState<Friend | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const hideToast = useCallback(() => setToast(null), [])
  const cancelRemove = useCallback(() => setRemoving(null), [])
  const closePhoto = useCallback(() => setViewing(null), [])
  const overview = useQuery({ queryKey: FRIENDS_QUERY_KEY, queryFn: friendsApi.overview })

  const respond = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) => (accept ? friendsApi.accept(id) : friendsApi.decline(id)),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: FRIENDS_QUERY_KEY }),
  })

  if (overview.isPending) return <p role="status" className="mx-1 mt-6 text-muted">Freunde werden geladen …</p>
  if (overview.isError) {
    return (
      <div role="alert" className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-line bg-card p-4">
        <p>Deine Freunde konnten nicht geladen werden.</p>
        <button type="button" onClick={() => void overview.refetch()} className="font-semibold text-accent-ink">
          Erneut versuchen
        </button>
      </div>
    )
  }

  const { friends, incoming } = overview.data

  return (
    <>
      {incoming.length > 0 && (
        <section aria-labelledby="requests-heading">
          <h2 id="requests-heading" className="mx-1 mt-6 mb-2.5 text-sm font-semibold text-muted">
            Anfragen ({incoming.length})
          </h2>
          <ul className="flex flex-col gap-2">
            {incoming.map((req) => (
              <li key={req.id} className="flex items-center gap-3 rounded-2xl border border-line bg-card px-3.5 py-3">
                <Avatar username={req.username} url={req.avatarUrl} size={40} />
                <span className="grow text-[15px] font-semibold">@{req.username}</span>
                <button
                  type="button"
                  aria-label={`Anfrage von ${req.username} ablehnen`}
                  disabled={respond.isPending}
                  onClick={() => respond.mutate({ id: req.id, accept: false })}
                  className="flex size-11 items-center justify-center rounded-xl border border-field bg-card text-muted"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label={`Anfrage von ${req.username} annehmen`}
                  disabled={respond.isPending}
                  onClick={() => respond.mutate({ id: req.id, accept: true })}
                  className="flex size-11 items-center justify-center rounded-xl bg-accent text-white hover:bg-accent-hover"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="today-heading">
        <h2 id="today-heading" className="mx-1 mt-6 mb-2.5 text-sm font-semibold text-muted">
          Heute
        </h2>
        {friends.length === 0 ? (
          <p className="mx-1 text-[15px] text-muted">Noch keine Freunde. Suche oben nach einem Nutzernamen.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {friends.map((friend) => (
              <li key={friend.username} className="flex items-center gap-3 rounded-2xl border border-line bg-card px-3.5 py-3">
                {friend.avatarUrl ? (
                  <button
                    type="button"
                    aria-label={`Profilbild von @${friend.username} vergrößern`}
                    onClick={() => {
                      setToast(null)
                      setViewing(friend)
                    }}
                    className="-m-0.5 shrink-0 rounded-full p-0.5"
                  >
                    <Avatar username={friend.username} url={friend.avatarUrl} size={40} />
                  </button>
                ) : (
                  <Avatar username={friend.username} url={null} size={40} />
                )}
                <Link to={`/friends/${friend.username}`} className="-my-3 flex min-w-0 grow items-center gap-3 py-5 text-[15px] font-semibold">
                  <span className="min-w-0 grow break-words">@{friend.username}</span>{' '}
                  <span className={friend.done ? 'text-accent-ink' : 'text-muted'}>{friend.done ? 'geschafft' : `${friend.completedCount}/5`}</span>
                </Link>
                <button
                  type="button"
                  aria-label={`@${friend.username} als Freund entfernen`}
                  onClick={() => {
                    setToast(null)
                    setRemoving(friend)
                  }}
                  className="-my-2 -mr-2.5 -ml-1 flex size-11 shrink-0 items-center justify-center text-subtle"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="9" cy="8" r="3.2" />
                    <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
                    <path d="M16 11h5" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mx-1 mt-3 text-xs leading-[18px] text-muted">
          Freunde sehen deine Aufgaben und Werte von heute. Fotos bleiben privat.
        </p>
      </section>

      <Toast message={toast} onHide={hideToast} />
      {viewing && <FriendPhoto friend={viewing} onClose={closePhoto} />}
      {removing && (
        <RemoveFriendSheet
          friend={removing}
          onCancel={cancelRemove}
          onRemoved={(username) => {
            setRemoving(null)
            setToast(`@${username} wurde entfernt`)
          }}
        />
      )}
    </>
  )
}
