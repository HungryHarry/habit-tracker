import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderApp, signedIn } from '../test/render-app'
import { createSlideshowVideo, VideoNotSupportedError } from './slideshow-video'

vi.mock('./slideshow-video', async (original) => ({
  ...(await original<typeof import('./slideshow-video')>()),
  createSlideshowVideo: vi.fn(),
}))

const createVideo = vi.mocked(createSlideshowVideo)

const history = (photoCount?: number) => ({
  firstDay: '2026-12-18',
  today: '2026-12-21',
  days: [],
  weights: [],
  photoCount,
  summary: { total: 3, done: 0, partial: 3, missed: 0 },
})
const photos = [1, 2, 4].map((dayNumber) => ({ dayNumber, url: `https://storage.test/photo-${dayNumber}.jpg?signature=${Math.random()}` }))

beforeEach(() => {
  // Time also moves on by itself, so `findBy` works; `play` skips ahead
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout'] })
  URL.createObjectURL = vi.fn(() => `blob:${Math.random()}`)
  URL.revokeObjectURL = vi.fn()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  createVideo.mockReset()
})

function renderStats(count: number | undefined = 3, failing?: string) {
  return renderApp('/stats', (path) => {
    if (path === '/api/entries/history') return { status: 200, body: history(count) }
    if (path === '/api/entries/photos') return { status: 200, body: { photos } }
    if (path.startsWith('/photo-')) return { status: path === failing ? 403 : 200, body: 'image' }
    return signedIn(path)
  })
}

async function openSlideshow() {
  fireEvent.click(await screen.findByRole('button', { name: /Slideshow ansehen/ }))
  await screen.findByRole('dialog', { name: 'Tagesfotos' })
}

/** Lets the slideshow run without waiting in real time; one `act` per slide, because React updates at its end */
async function play(ms: number) {
  for (let passed = 0; passed < ms; passed += 500) await act(() => vi.advanceTimersByTimeAsync(500))
}

describe('photo slideshow', () => {
  it('has no card without photos or with an older backend', async () => {
    renderStats(0)
    await screen.findByRole('region', { name: 'Kalender' })
    expect(screen.queryByText('Tagesfoto')).not.toBeInTheDocument()
  })

  it('plays all photos and stops at the last one', async () => {
    renderStats()
    expect(await screen.findByRole('button', { name: 'Tagesfoto: 3 Fotos seit Day 1, Slideshow ansehen' })).toBeInTheDocument()
    await openSlideshow()

    expect(await screen.findByRole('img', { name: 'Tagesfoto von Day 1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
    await play(500)
    expect(screen.getByRole('img', { name: 'Tagesfoto von Day 2' })).toBeInTheDocument()
    await play(500)
    expect(screen.getByRole('img', { name: 'Tagesfoto von Day 4' })).toBeInTheDocument()
    expect(screen.getByText('Foto 3 von 3')).toBeInTheDocument()
    await play(500)
    expect(screen.getByRole('button', { name: 'Nochmal abspielen' })).toBeInTheDocument()
    expect(screen.getByTestId('slide-progress')).toHaveStyle({ width: '100%' })
  })

  it('steps by hand and then stays on the photo', async () => {
    renderStats()
    await openSlideshow()
    await screen.findByRole('img', { name: 'Tagesfoto von Day 1' })
    fireEvent.click(screen.getByRole('button', { name: 'Nächstes Foto' }))
    expect(await screen.findByRole('img', { name: 'Tagesfoto von Day 2' })).toBeInTheDocument()
    await play(2000)
    expect(screen.getByText('Foto 2 von 3')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Vorheriges Foto' }))
    expect(screen.getByText('Foto 1 von 3')).toBeInTheDocument()
  })

  it('downloads each photo only once, also when it is opened again', async () => {
    const { fetchMock } = renderStats()
    await openSlideshow()
    await screen.findByRole('img', { name: 'Tagesfoto von Day 1' })
    await play(2000)
    expect(screen.getByRole('button', { name: 'Nochmal abspielen' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }))
    await openSlideshow()
    await screen.findByRole('img', { name: 'Tagesfoto von Day 1' })
    expect(fetchMock.mock.calls.filter(([url]) => String(url).startsWith('https://storage.test/'))).toHaveLength(3)
  })

  it('goes on when a photo cannot be loaded', async () => {
    renderStats(3, '/photo-2.jpg')
    await openSlideshow()
    await screen.findByRole('img', { name: 'Tagesfoto von Day 1' })
    await play(1000) // the automatic second attempt
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vorheriges Foto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vorheriges Foto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nächstes Foto' }))
    expect(await screen.findByText('Dieses Foto konnte nicht geladen werden.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Abspielen' }))
    expect(await screen.findByRole('img', { name: 'Tagesfoto von Day 4' })).toBeInTheDocument()
  })

  it('creates the video once and downloads it', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    createVideo.mockResolvedValue(new File(['x'], 'v.mp4', { type: 'video/mp4' }))
    renderStats()
    await openSlideshow()
    fireEvent.click(await screen.findByRole('button', { name: 'Video herunterladen' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Video heruntergeladen' }))
    expect(click).toHaveBeenCalledTimes(2)
    expect(createVideo).toHaveBeenCalledTimes(1)
    expect(createVideo).toHaveBeenCalledWith(expect.objectContaining({ count: 3, name: 'tagesfotos-day-1-bis-4.mp4' }))
    click.mockRestore()
  })

  it('offers the share sheet on phones and asks for another tap when the browser blocks it', async () => {
    const share = vi.fn().mockRejectedValueOnce(new DOMException('tap needed', 'NotAllowedError')).mockResolvedValue(undefined)
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)' }))
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { share, canShare: () => true }))
    const file = new File(['x'], 'v.mp4', { type: 'video/mp4' })
    createVideo.mockResolvedValue(file)
    renderStats()
    await openSlideshow()
    fireEvent.click(await screen.findByRole('button', { name: 'Video herunterladen' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Video sichern oder teilen' }))
    await waitFor(() => expect(share).toHaveBeenCalledTimes(2))
    expect(share).toHaveBeenLastCalledWith({ files: [file] })
  })

  it('says when the browser cannot create a video', async () => {
    createVideo.mockRejectedValue(new VideoNotSupportedError())
    renderStats()
    await openSlideshow()
    fireEvent.click(await screen.findByRole('button', { name: 'Video herunterladen' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('kann leider kein Video erstellen')
    expect(screen.getByRole('button', { name: 'Video herunterladen' })).toBeEnabled()
  })
})
