import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useRef } from 'react'
import { FormError } from '../components/AuthLayout'
import { Avatar } from '../components/Avatar'
import { useModal } from '../components/use-modal'
import { ApiError } from '../lib/api'
import { friendDayQueryKey, FRIENDS_QUERY_KEY, friendsApi, type Friend, type FriendsOverview } from './friends-api'

type RemoveFriendSheetProps = {
  friend: Friend
  onCancel: () => void
  onRemoved: (username: string) => void
}

async function removeFriend(username: string): Promise<void> {
  try {
    await friendsApi.remove(username)
  } catch (error) {
    // The other person was faster: the friendship is already gone
    if (error instanceof ApiError && error.code === 'NOT_FRIENDS') return
    throw error
  }
}

/** Asks before a friendship ends for both sides (wireframe 8b). */
export function RemoveFriendSheet({ friend, onCancel, onRemoved }: RemoveFriendSheetProps) {
  const titleId = useId()
  const textId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const queryClient = useQueryClient()
  // Starts on "Abbrechen", so Enter does not remove anyone by accident
  useModal(panelRef, '[data-cancel]', onCancel)

  const remove = useMutation({
    mutationFn: () => removeFriend(friend.username),
    onSuccess: async () => {
      // A list that is still loading could bring the friend back
      await queryClient.cancelQueries({ queryKey: FRIENDS_QUERY_KEY })
      queryClient.setQueryData<FriendsOverview>(
        FRIENDS_QUERY_KEY,
        (data) => data && { ...data, friends: data.friends.filter((f) => f.username !== friend.username) },
      )
      queryClient.removeQueries({ queryKey: friendDayQueryKey(friend.username) })
      void queryClient.invalidateQueries({ queryKey: FRIENDS_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: ['user-search'] })
      onRemoved(friend.username)
    },
  })

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center">
      <div aria-hidden="true" className="absolute inset-0 bg-zinc-900/45" onClick={onCancel} />
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        className="relative flex max-h-[90dvh] w-full max-w-md flex-col overflow-y-auto *:shrink-0 rounded-t-3xl bg-card px-6 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom))]"
      >
        <div aria-hidden="true" className="mb-5 h-1 w-10 self-center rounded-full bg-field" />
        <Avatar username={friend.username} url={friend.avatarUrl} size={56} />
        <h2 id={titleId} className="mt-4 text-[22px] leading-7 font-bold">
          @{friend.username} entfernen?
        </h2>
        <div id={textId} className="mt-2 flex flex-col gap-2 text-[15px] leading-[22px] text-ink-soft">
          <p>
            Ihr seht dann nicht mehr, wie viele Aufgaben der andere erledigt hat. Du verschwindest auch aus der Freundesliste von @
            {friend.username}.
          </p>
          <p>Wollt ihr später wieder befreundet sein, müsst ihr euch neu anfragen.</p>
        </div>
        {remove.isError && (
          <div className="mt-4">
            <FormError message="Das hat nicht geklappt. Bitte versuche es noch einmal." />
          </div>
        )}
        <button
          type="button"
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
          className="mt-6 h-13 rounded-[14px] bg-danger text-base font-semibold text-white disabled:opacity-60"
        >
          {remove.isPending ? 'Wird entfernt …' : 'Freund entfernen'}
        </button>
        <button type="button" data-cancel onClick={onCancel} className="mt-2.5 h-13 rounded-[14px] border border-field bg-card text-base font-semibold">
          Abbrechen
        </button>
      </div>
    </div>
  )
}
