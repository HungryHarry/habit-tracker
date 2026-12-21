export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const MAX_EDGE = 2000

/**
 * Shrinks a photo in the browser before the upload, so phone photos of
 * several MB upload quickly on mobile data. The server shrinks and cleans
 * the image again (EXIF removal), so this is only an optimization: if the
 * browser cannot decode the file, it is sent as it is.
 */
export async function prepareImage(file: File): Promise<Blob> {
  if (typeof createImageBitmap !== 'function') return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    return blob && blob.size < file.size ? blob : file
  } catch {
    return file
  }
}

/** Client-side check for a friendly message; the server checks again. */
export function checkImageFile(file: File): string | null {
  if (!file.type.startsWith('image/')) return 'Bitte wähle ein Bild aus.'
  if (file.size > MAX_UPLOAD_BYTES) return 'Das Bild ist zu groß (höchstens 10 MB).'
  return null
}
