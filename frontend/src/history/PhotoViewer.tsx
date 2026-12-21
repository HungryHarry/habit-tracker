import { Sheet } from '../components/Sheet'

/** Shows the photo of a past day, read-only. */
export function PhotoViewer({ url, onClose }: { url: string | null; onClose: () => void }) {
  return (
    <Sheet title="Tagesfoto" onClose={onClose}>
      {url ? (
        // Always the whole photo, never cropped
        <div className="mt-4 flex justify-center rounded-2xl bg-zinc-100 p-3">
          <img src={url} alt="Tagesfoto" className="block max-h-[70dvh] w-auto max-w-full" />
        </div>
      ) : (
        <p className="mt-4 text-muted">Das Foto ist gerade nicht verfügbar.</p>
      )}
    </Sheet>
  )
}
