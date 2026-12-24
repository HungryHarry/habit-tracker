import { useState } from 'react'

type AvatarProps = {
  username: string
  /** Signed link to the profile picture; without one the initial is shown. */
  url?: string | null
  size: 36 | 40 | 44 | 56 | 64 | 80 | 300
  muted?: boolean
}

const SIZES = {
  36: 'size-9 text-sm',
  40: 'size-10 text-base',
  44: 'size-11 text-[15px]',
  56: 'size-14 text-xl',
  64: 'size-16 text-xl',
  80: 'size-20 text-2xl',
  300: 'size-[300px] text-8xl',
}

/** Profile picture, or the user's initial when there is none (or it fails to load). */
export function Avatar({ username, url, size, muted = false }: AvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const base = `flex shrink-0 items-center justify-center overflow-hidden rounded-full ${SIZES[size]}`

  if (url && url !== failedUrl) {
    return (
      <span aria-hidden="true" className={`${base} bg-fill`}>
        <img src={url} alt="" className="size-full object-cover" onError={() => setFailedUrl(url)} />
      </span>
    )
  }
  return (
    <span aria-hidden="true" className={`${base} font-semibold text-ink-soft ${muted ? 'bg-hair' : 'bg-fill'}`}>
      {username.charAt(0).toUpperCase()}
    </span>
  )
}
