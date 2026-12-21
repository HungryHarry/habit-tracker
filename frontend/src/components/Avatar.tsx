type AvatarProps = {
  username: string
  size: 36 | 40 | 64
  muted?: boolean
}

const SIZES = { 36: 'size-9 text-sm', 40: 'size-10 text-base', 64: 'size-16 text-xl' }

/** Initial of the user until profile pictures can be uploaded. */
export function Avatar({ username, size, muted = false }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold text-zinc-700 ${SIZES[size]} ${muted ? 'bg-zinc-100' : 'bg-line'}`}
    >
      {username.charAt(0).toUpperCase()}
    </span>
  )
}
