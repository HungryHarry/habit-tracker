import { Sheet } from '../components/Sheet'

/** Shows the photo of a past day, read-only. */
export function PhotoViewer({ url, onClose }: { url: string | null; onClose: () => void }) {
  return (
    <Sheet title="Tagesfoto" onClose={onClose}>
      {url ? (
        <img src={url} alt="Tagesfoto" className="mt-4 w-full rounded-2xl bg-zinc-100 object-contain" />
      ) : (
        <p className="mt-4 text-muted">Das Foto ist gerade nicht verfügbar.</p>
      )}
    </Sheet>
  )
}
