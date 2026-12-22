import { useEffect, useState } from 'react'
import { FormError } from '../components/AuthLayout'
import { Sheet } from '../components/Sheet'
import { checkImageFile } from '../photos/prepare-image'
import { PhotoPicker } from '../photos/PhotoPicker'

type PhotoSheetProps = {
  photoUrl: string | null
  /** True without a `photoUrl` while the app still shows data from the last visit */
  hasPhoto: boolean
  /** Shown on the preview; the server draws the same label into the stored photo */
  dayNumber: number
  pending: boolean
  error: string | null
  onSave: (file: File) => void
  onRemove: () => void
  onClose: () => void
}

const outline =
  'flex h-12 items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white text-[15px] font-semibold text-ink disabled:opacity-60'

/**
 * Daily photo upload (wireframes 9 and 9b). The preview is at most 392 px high like the
 * wireframe, but never more than 40 % of the screen, so everything fits on an iPhone.
 */
export function PhotoSheet({ photoUrl, hasPhoto, dayNumber, pending, error, onSave, onRemove, onClose }: PhotoSheetProps) {
  const [picked, setPicked] = useState<{ file: File; preview: string } | null>(null)
  const [validation, setValidation] = useState<string | null>(null)
  const file = picked?.file ?? null

  // Free the preview's memory when it is replaced or the sheet closes
  useEffect(() => {
    if (!picked) return
    return () => URL.revokeObjectURL(picked.preview)
  }, [picked])

  function pick(next: File) {
    const problem = checkImageFile(next)
    setValidation(problem)
    if (!problem) setPicked({ file: next, preview: URL.createObjectURL(next) })
  }

  const shown = picked?.preview ?? photoUrl

  return (
    <Sheet title="Tagesfoto" onClose={onClose}>
      {shown ? (
        <>
          <div className="mt-5 flex flex-col items-center gap-2 rounded-2xl bg-zinc-100 p-3">
            {picked ? (
              <>
                {/* Preview of what the server stores: the whole photo with frame and label */}
                <div className="relative inline-block max-w-full border-[3px] border-accent leading-none">
                  <img src={picked.preview} alt="Vorschau des neuen Tagesfotos" className="block max-h-[min(392px,40dvh)] w-auto max-w-full" />
                  {/* "DAY" never moves: the number has a fixed room for 3 digits plus their letter spacing (wireframe 9c) */}
                  <span className="absolute right-0 bottom-0 flex items-baseline gap-1 rounded-tl-md bg-accent pt-1 pr-1.5 pb-[3px] pl-2 text-[13px] leading-[18px] font-bold tracking-[0.5px] text-white">
                    <span>DAY</span>
                    <span data-testid="day-number" className="w-[calc(3ch+1.5px)] tabular-nums">
                      {dayNumber}
                    </span>
                  </span>
                </div>
                <span className="text-xs text-muted">So wird dein Foto gespeichert</span>
              </>
            ) : (
              // Stored photos already carry frame and label
              <img src={shown} alt="Dein Tagesfoto" className="block max-h-[min(392px,40dvh)] w-auto max-w-full" />
            )}
          </div>
          <PhotoPicker onPick={pick} disabled={pending} className={`mt-3 ${outline}`}>
            Anderes Foto wählen
          </PhotoPicker>
        </>
      ) : (
        <>
          <div className="mt-5 flex h-[calc(min(392px,40dvh)+54px)] w-full flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-zinc-300 bg-ground px-6 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <CameraIcon size={28} />
            </span>
            <span className="text-base font-semibold">{hasPhoto ? 'Dein Foto wird geladen …' : 'Noch kein Foto für heute'}</span>
            {!hasPhoto && <span className="text-sm text-muted">Mach ein neues Foto oder wähle eins aus deiner Galerie.</span>}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <PhotoPicker onPick={pick} camera disabled={pending} className={outline}>
              <CameraIcon size={18} />
              Kamera
            </PhotoPicker>
            <PhotoPicker onPick={pick} disabled={pending} className={outline}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="4" y="4" width="16" height="16" rx="3" />
                <circle cx="9" cy="9.5" r="1.5" />
                <path d="M20 15l-4.5-4.5L6 20" />
              </svg>
              Galerie
            </PhotoPicker>
          </div>
        </>
      )}

      <div className="mt-4">
        <FormError message={validation ?? error} />
      </div>
      <p className="mt-3 text-[13px] leading-[18px] text-muted">Dein Foto bleibt privat. Du kannst es heute bis 23:59 noch austauschen.</p>

      <button
        type="button"
        disabled={!file || pending}
        onClick={() => file && onSave(file)}
        className="mt-6 h-13 rounded-[14px] bg-accent text-base font-semibold text-white hover:bg-accent-hover disabled:bg-zinc-100 disabled:text-muted"
      >
        {pending ? 'Wird hochgeladen …' : 'Speichern'}
      </button>
      {photoUrl && !file && (
        <button type="button" disabled={pending} onClick={onRemove} className="mt-3 h-12 rounded-[14px] text-base font-semibold text-danger disabled:opacity-60">
          Foto entfernen
        </button>
      )}
    </Sheet>
  )
}

function CameraIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.5-2h5.6l1.5 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
      <circle cx="12" cy="13" r="3.2" />
    </svg>
  )
}
