import { useRef } from 'react'
import { Avatar } from '../components/Avatar'
import { useModal } from '../components/use-modal'
import type { Friend } from './friends-api'

/** A friend's profile picture, enlarged (wireframe 8c). Closes with the button, Escape or a tap beside the picture. */
export function FriendPhoto({ friend, onClose }: { friend: Friend; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null)
  useModal(panelRef, 'button', onClose)

  return (
    <div ref={panelRef} role="dialog" aria-modal="true" aria-label={`Profilbild von @${friend.username}`} className="fixed inset-0 z-20">
      <div aria-hidden="true" data-testid="backdrop" className="absolute inset-0 bg-zinc-900/82" onClick={onClose} />
      <button
        type="button"
        onClick={onClose}
        aria-label="Profilbild schließen"
        className="absolute top-[calc(1.75rem+env(safe-area-inset-top))] right-5 flex size-11 items-center justify-center rounded-full border border-line bg-card text-ink"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      {/* Taps beside the picture go through to the backdrop */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-6">
        <div className="pointer-events-auto rounded-full motion-safe:animate-photo-in">
          <Avatar username={friend.username} url={friend.avatarUrl} size={300} />
        </div>
        <span className="text-xl font-semibold text-white">@{friend.username}</span>
      </div>
    </div>
  )
}
