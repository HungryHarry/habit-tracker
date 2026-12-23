/** Portrait 9:16, fills a phone screen */
export const VIDEO_WIDTH = 1080
export const VIDEO_HEIGHT = 1920
/** 12 frames at 24 fps are the 0.5 s per photo of the slideshow; many apps reject lower frame rates */
const FRAME_RATE = 24
const FRAMES_PER_PHOTO = 12
const BACKGROUND = '#18181b'

/** Largest centred rectangle that shows the whole photo, never cropped. */
export function fitPhoto(width: number, height: number) {
  const scale = Math.min(VIDEO_WIDTH / width, VIDEO_HEIGHT / height)
  const fitted = { width: Math.round(width * scale), height: Math.round(height * scale) }
  return { ...fitted, x: Math.round((VIDEO_WIDTH - fitted.width) / 2), y: Math.round((VIDEO_HEIGHT - fitted.height) / 2) }
}

export class VideoNotSupportedError extends Error {}

type Options = {
  name: string
  count: number
  loadPhoto: (index: number) => Promise<Blob>
  /** 0 to 1 */
  onProgress: (progress: number) => void
  signal: AbortSignal
}

/**
 * Turns the photos into an MP4 (H.264) on the device: nothing is uploaded or
 * stored in the cloud (ADR-16). The encoder library is only loaded when needed.
 */
export async function createSlideshowVideo({ name, count, loadPhoto, onProgress, signal }: Options): Promise<File> {
  const { BufferTarget, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output, Quality } = await import('mediabunny')
  const quality = new Quality('high')
  if (!(await canEncodeVideo('avc', { width: VIDEO_WIDTH, height: VIDEO_HEIGHT, quality, frameRate: FRAME_RATE }))) {
    throw new VideoNotSupportedError('H.264 encoding is not available')
  }

  const canvas = document.createElement('canvas')
  canvas.width = VIDEO_WIDTH
  canvas.height = VIDEO_HEIGHT
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) throw new VideoNotSupportedError('Canvas is not available')

  const target = new BufferTarget()
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target })
  const source = new CanvasSource(canvas, { codec: 'avc', quality })
  output.addVideoTrack(source, { frameRate: FRAME_RATE })

  try {
    await output.start()
    for (let index = 0; index < count; index++) {
      const photo = await createImageBitmap(await loadPhoto(index))
      const { x, y, width, height } = fitPhoto(photo.width, photo.height)
      context.fillStyle = BACKGROUND
      context.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT)
      context.drawImage(photo, x, y, width, height)
      photo.close()
      for (let i = 0; i < FRAMES_PER_PHOTO; i++) {
        signal.throwIfAborted()
        await source.add((index * FRAMES_PER_PHOTO + i) / FRAME_RATE, 1 / FRAME_RATE)
      }
      onProgress((index + 1) / count)
    }
    await output.finalize()
  } catch (error) {
    if (output.state !== 'finalized') await output.cancel()
    throw error
  }
  if (!target.buffer) throw new Error('The video is empty')
  return new File([target.buffer], name, { type: 'video/mp4' })
}

/** Phones save files through the share sheet; a download link does nothing useful in a home screen app. */
export function savesByShareSheet(file: File): boolean {
  return window.matchMedia?.('(pointer: coarse)').matches === true && navigator.canShare?.({ files: [file] }) === true
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  // The browser needs the link until the download has started
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
