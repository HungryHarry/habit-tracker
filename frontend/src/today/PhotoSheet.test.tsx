import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyDay, renderApp, signedIn } from '../test/render-app'

beforeEach(() => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:preview'), revokeObjectURL: vi.fn() }))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const photo = () => new File(['jpeg-bytes'], 'IMG_0001.jpg', { type: 'image/jpeg' })
const withPhoto = {
  ...emptyDay,
  completedCount: 1,
  entry: { ...emptyDay.entry, hasPhoto: true, photoUrl: 'https://storage.test/users/u1/daily/a.jpg?sig' },
}

async function openSheet() {
  await userEvent.setup().click(await screen.findByRole('button', { name: /^Tagesfoto:/ }))
  return screen.getByRole('dialog', { name: 'Tagesfoto' })
}

describe('PhotoSheet', () => {
  it('uploads a photo from the gallery', async () => {
    const { fetchMock } = renderApp('/', (path, init) =>
      path === '/api/entries/2026-12-21/photo' && init.method === 'PUT' ? { status: 200, body: withPhoto } : signedIn(path),
    )
    const sheet = await openSheet()
    expect(within(sheet).getByText('Noch kein Foto für heute')).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Speichern' })).toBeDisabled()

    fireEvent.change(within(sheet).getByTestId('gallery-input'), { target: { files: [photo()] } })
    expect(within(sheet).getByRole('img', { name: 'Vorschau des neuen Tagesfotos' })).toHaveAttribute('src', 'blob:preview')
    // Frame label of the day, as the server will store it (wireframe 9b)
    expect(within(sheet).getByText('DAY')).toBeInTheDocument()
    expect(within(sheet).getByTestId('day-number')).toHaveTextContent('2')
    expect(within(sheet).getByText('So wird dein Foto gespeichert')).toBeInTheDocument()
    await userEvent.setup().click(within(sheet).getByRole('button', { name: 'Speichern' }))

    expect(await screen.findByRole('button', { name: 'Tagesfoto: hochgeladen, erledigt' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const upload = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/photo'))
    const body = (upload?.[1] as RequestInit | undefined)?.body
    expect(body).toBeInstanceOf(FormData)
    expect((body as FormData).get('photo')).toBeInstanceOf(Blob)
  })

  it('offers the camera on phones', async () => {
    renderApp('/', (path) => signedIn(path))
    const sheet = await openSheet()
    expect(within(sheet).getByRole('button', { name: 'Kamera' })).toBeInTheDocument()
    expect(within(sheet).getByTestId('camera-input')).toHaveAttribute('capture', 'environment')
  })

  it('rejects files that are not images before uploading', async () => {
    const { fetchMock } = renderApp('/', (path) => signedIn(path))
    const sheet = await openSheet()
    fireEvent.change(within(sheet).getByTestId('gallery-input'), {
      target: { files: [new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' })] },
    })
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Bitte wähle ein Bild aus.')
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/photo'))).toBe(false)
  })

  it('shows a server error', async () => {
    renderApp('/', (path, init) =>
      path === '/api/entries/2026-12-21/photo' && init.method === 'PUT'
        ? { status: 400, body: { code: 'UNSUPPORTED_IMAGE', message: 'x' } }
        : signedIn(path),
    )
    const sheet = await openSheet()
    fireEvent.change(within(sheet).getByTestId('gallery-input'), { target: { files: [photo()] } })
    await userEvent.setup().click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('nicht als Bild lesen')
  })

  it('shows and removes the saved photo', async () => {
    const { fetchMock } = renderApp('/', (path, init) =>
      path === '/api/entries/2026-12-21/photo' && init.method === 'DELETE' ? { status: 200, body: emptyDay } : signedIn(path, withPhoto),
    )
    const sheet = await openSheet()
    expect(within(sheet).getByRole('img', { name: 'Dein Tagesfoto' })).toHaveAttribute('src', withPhoto.entry.photoUrl)
    expect(within(sheet).getByRole('button', { name: 'Anderes Foto wählen' })).toBeInTheDocument()

    await userEvent.setup().click(within(sheet).getByRole('button', { name: 'Foto entfernen' }))

    expect(await screen.findByRole('button', { name: 'Tagesfoto: offen' })).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === 'DELETE')).toBe(true)
  })
})
