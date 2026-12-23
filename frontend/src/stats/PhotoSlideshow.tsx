import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { FormError } from '../components/AuthLayout'
import { Sheet } from '../components/Sheet'
import { entriesApi, PHOTOS_QUERY_KEY, type DayPhoto } from '../today/entries-api'
import { usePhotoLinks, usePhotoLoader } from './photo-files'
import { createSlideshowVideo, downloadFile, savesByShareSheet, VideoNotSupportedError } from './slideshow-video'

const SLIDE_MS = 500

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

/** All daily photos since DAY 1, half a second each, and as a video (wireframe 10e). */
export function PhotoSlideshow({ onClose }: { onClose: () => void }) {
  // The signed links are valid for an hour
  const query = useQuery({ queryKey: PHOTOS_QUERY_KEY, queryFn: entriesApi.photos, staleTime: 30 * 60_000, refetchOnWindowFocus: false })
  const photos = query.data?.photos

  return (
    <Sheet title="Tagesfotos" onClose={onClose}>
      {query.isPending && (
        <p role="status" className="mt-4 text-muted">
          Deine Fotos werden geladen …
        </p>
      )}
      {!photos && query.isError && (
        <div role="alert" className="mt-4 flex flex-col items-start gap-3">
          <p>Deine Fotos konnten nicht geladen werden.</p>
          <button type="button" onClick={() => void query.refetch()} className="font-semibold text-accent">
            Erneut versuchen
          </button>
        </div>
      )}
      {photos?.length === 0 && <p className="mt-4 text-muted">Deine Fotos sind gerade nicht verfügbar.</p>}
      {photos && photos.length > 0 && <Player photos={photos} />}
    </Sheet>
  )
}

const stepButton = 'flex size-12 shrink-0 items-center justify-center rounded-xl border border-zinc-300 bg-white text-ink'

function Player({ photos }: { photos: DayPhoto[] }) {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(() => !prefersReducedMotion())
  /** Puts the bar back to 0 without an animation before it plays from the start */
  const [rewind, setRewind] = useState(playing)
  const links = usePhotoLinks(photos, index)

  const count = photos.length
  const link = links[index]
  const isLast = index >= count - 1
  const ready = link !== undefined
  const nextReady = isLast || links[index + 1] !== undefined

  useEffect(() => {
    if (!rewind || !ready) return
    const timer = setTimeout(() => setRewind(false), 40)
    return () => clearTimeout(timer)
  }, [rewind, ready])

  // On a slow connection the slideshow waits for the next photo instead of showing a gap
  useEffect(() => {
    if (!playing || !ready || !nextReady) return
    const timer = setTimeout(() => (isLast ? setPlaying(false) : setIndex(index + 1)), SLIDE_MS)
    return () => clearTimeout(timer)
  }, [playing, ready, nextReady, isLast, index])

  function step(to: number) {
    setPlaying(false)
    setRewind(false)
    setIndex(Math.min(count - 1, Math.max(0, to)))
  }

  function toggle() {
    if (playing) return step(index)
    setIndex(isLast ? 0 : index + 1)
    setRewind(isLast)
    setPlaying(true)
  }

  return (
    <>
      {/* Fixed height, so nothing jumps between photos; everything fits on an iPhone */}
      <div className="mt-4 flex h-[clamp(200px,calc(90dvh-360px),470px)] items-center justify-center rounded-2xl bg-zinc-100 p-3">
        {link ? (
          // Stored photos already carry frame and label
          <img src={link} alt={`Tagesfoto von Day ${photos[index].dayNumber}`} className="block max-h-full max-w-full" />
        ) : (
          <p className="text-sm text-muted">{link === null ? 'Dieses Foto konnte nicht geladen werden.' : 'Foto wird geladen …'}</p>
        )}
      </div>
      <div aria-hidden="true" className="mt-4 h-1.5 overflow-hidden rounded-full bg-line">
        <div
          data-testid="slide-progress"
          className="h-1.5 rounded-full bg-accent motion-reduce:transition-none!"
          style={{
            width: `${rewind ? 0 : ((index + 1) / count) * 100}%`,
            transition: rewind ? 'none' : playing ? `width ${SLIDE_MS}ms linear` : 'width 200ms ease-out',
          }}
        />
      </div>
      <p className="mt-2 text-center text-[13px] leading-[18px] text-muted tabular-nums">
        Foto {index + 1} von {count}
      </p>
      <div className="mt-3.5 flex gap-3">
        <button type="button" aria-label="Vorheriges Foto" onClick={() => step(index - 1)} className={stepButton}>
          <Icon size={20} path="M15 18l-6-6 6-6" />
        </button>
        <button type="button" onClick={toggle} className="flex h-12 grow items-center justify-center gap-2 rounded-xl bg-accent text-[15px] font-semibold text-white hover:bg-accent-hover">
          <Icon size={18} path={playing ? 'M8 5v14M16 5v14' : 'M7 5l12 7-12 7z'} />
          {playing ? 'Pause' : isLast ? 'Nochmal abspielen' : 'Abspielen'}
        </button>
        <button type="button" aria-label="Nächstes Foto" onClick={() => step(index + 1)} className={stepButton}>
          <Icon size={20} path="M9 6l6 6-6 6" />
        </button>
      </div>
      <VideoButton photos={photos} />
    </>
  )
}

type VideoState =
  | { step: 'idle' }
  | { step: 'creating'; progress: number }
  | { step: 'ready'; file: File; downloaded: boolean }
  | { step: 'failed'; message: string }

function VideoButton({ photos }: { photos: DayPhoto[] }) {
  const loadPhoto = usePhotoLoader()
  const [video, setVideo] = useState<VideoState>({ step: 'idle' })
  const creation = useRef<AbortController | null>(null)

  // Stop encoding when the sheet closes
  useEffect(() => () => creation.current?.abort(), [])

  async function save(file: File) {
    if (!savesByShareSheet(file)) {
      downloadFile(file)
      setVideo({ step: 'ready', file, downloaded: true })
      return
    }
    setVideo({ step: 'ready', file, downloaded: false })
    // Rejects when the sheet is dismissed, or when creating the video took so long
    // that the browser wants another tap. The button stays there for both.
    await navigator.share({ files: [file] }).catch(() => {})
  }

  async function create() {
    const controller = new AbortController()
    creation.current = controller
    setVideo({ step: 'creating', progress: 0 })
    try {
      const file = await createSlideshowVideo({
        name: `tagesfotos-day-${photos[0].dayNumber}-bis-${photos[photos.length - 1].dayNumber}.mp4`,
        count: photos.length,
        loadPhoto: (index) => loadPhoto(photos[index]),
        onProgress: (progress) => !controller.signal.aborted && setVideo({ step: 'creating', progress }),
        signal: controller.signal,
      })
      if (!controller.signal.aborted) await save(file)
    } catch (error) {
      if (controller.signal.aborted) return
      setVideo({
        step: 'failed',
        message:
          error instanceof VideoNotSupportedError
            ? 'Dein Browser kann leider kein Video erstellen. Aktualisiere ihn oder versuche es auf einem anderen Gerät.'
            : 'Das Video konnte nicht erstellt werden. Bitte versuche es nochmal.',
      })
    }
  }

  const creating = video.step === 'creating'
  const downloaded = video.step === 'ready' && video.downloaded
  return (
    <>
      <button
        type="button"
        disabled={creating}
        onClick={() => void (video.step === 'ready' ? save(video.file) : create())}
        className="mt-3 flex h-12 items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white text-[15px] font-semibold text-ink tabular-nums disabled:text-muted"
      >
        <Icon size={18} path={downloaded ? 'M5 12.5l4.5 4.5L19 7.5' : 'M12 4v11M7 10.5l5 5 5-5M5 20h14'} />
        {creating
          ? `Video wird erstellt … ${Math.round(video.progress * 100)} %`
          : downloaded
            ? 'Video heruntergeladen'
            : video.step === 'ready'
              ? 'Video sichern oder teilen'
              : 'Video herunterladen'}
      </button>
      {video.step === 'failed' && (
        <div className="mt-3">
          <FormError message={video.message} />
        </div>
      )}
    </>
  )
}

function Icon({ size, path }: { size: number; path: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  )
}
