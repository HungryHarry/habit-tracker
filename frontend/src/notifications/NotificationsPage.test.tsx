import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderApp, signedIn } from '../test/render-app'
import type { DeviceView, PushSettings } from './push-api'

const off: PushSettings = { wakeup: false, wakeupHour: 7, evening: false, eveningHour: 20, friendRequests: false }
const hours = { wakeup: { min: 5, max: 11 }, evening: { min: 17, max: 23 } }
const ENDPOINT = 'https://web.push.apple.com/device-1'

/** Browser with push support; `subscribed`: this device already gets messages. */
function stubPush({ permission = 'default' as NotificationPermission, answer = 'granted' as NotificationPermission, subscribed = false } = {}) {
  const subscription = {
    endpoint: ENDPOINT,
    toJSON: () => ({ endpoint: ENDPOINT, keys: { p256dh: 'p', auth: 'a' } }),
    unsubscribe: vi.fn(async () => {
      current = null
      return true
    }),
  }
  let current: typeof subscription | null = subscribed ? subscription : null
  const subscribe = vi.fn(async () => (current = subscription))
  const registration = { pushManager: { subscribe, getSubscription: async () => current } }
  const serviceWorker = Object.assign(new EventTarget(), {
    register: vi.fn(async () => registration),
    getRegistration: async () => registration,
    ready: Promise.resolve(registration),
  })
  const notification = { permission, requestPermission: vi.fn(async () => (notification.permission = answer)) }
  vi.stubGlobal('Notification', notification)
  vi.stubGlobal('PushManager', class {})
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: serviceWorker })
  return { subscribe, subscription, notification, serviceWorker }
}

function render({ settings = off, publicKey = 'key' as string | null, saveStatus = 200 } = {}, path = '/account/notifications') {
  const saved: { subscription: unknown; settings: PushSettings }[] = []
  const read: unknown[] = []
  const { fetchMock } = renderApp(path, (url, init) => {
    if (url === '/api/auth/logout') return { status: 204 }
    if (url !== '/api/push/device') return signedIn(url)
    const body = JSON.parse(String(init.body))
    if (init.method === 'POST') {
      read.push(body)
      return { status: 200, body: { publicKey, hours, settings } satisfies DeviceView }
    }
    saved.push(body)
    return { status: saveStatus, body: { publicKey, hours, settings: body.settings } }
  })
  return { saved, read, fetchMock }
}

const toggle = (name: string) => screen.findByRole('switch', { name })

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('notifications page', () => {
  it('is reached from the account and starts with everything off', async () => {
    const { notification } = stubPush()
    render({}, '/account')
    await userEvent.click(await screen.findByRole('link', { name: 'Benachrichtigungen' }))
    for (const name of ['Wakeup Call', 'Abendreminder', 'Freundesanfragen']) expect(await toggle(name)).not.toBeChecked()
    expect(screen.queryByText('Uhrzeit')).not.toBeInTheDocument()
    expect(notification.requestPermission).not.toHaveBeenCalled()
  })

  it('asks for permission with the first switch and saves the device', async () => {
    const { subscribe } = stubPush()
    const { saved, read } = render()
    await userEvent.click(await toggle('Abendreminder'))
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Abendreminder' })).toBeChecked())
    expect(await screen.findByText('20:00')).toBeInTheDocument()
    expect(read).toEqual([{ endpoint: null }])
    expect(subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: 'key' })
    expect(saved).toEqual([{ subscription: { endpoint: ENDPOINT, keys: { p256dh: 'p', auth: 'a' } }, settings: { ...off, evening: true } }])
  })

  it('changes the time within the possible hours', async () => {
    stubPush({ permission: 'granted', subscribed: true })
    const { saved, read } = render({ settings: { ...off, wakeup: true, wakeupHour: 10 } })
    await userEvent.click(await screen.findByRole('button', { name: 'Uhrzeit für Wakeup Call ändern' }))
    const dialog = within(screen.getByRole('alertdialog', { name: 'Wakeup Call' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Eine Stunde später' }))
    expect(dialog.getByText('11:00')).toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Eine Stunde später' })).toBeDisabled()
    expect(saved).toEqual([])
    await userEvent.click(dialog.getByRole('button', { name: 'Uhrzeit übernehmen' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(screen.getByText('11:00')).toBeInTheDocument()
    expect(read).toEqual([{ endpoint: ENDPOINT }])
    expect(saved[0].settings).toEqual({ ...off, wakeup: true, wakeupHour: 11 })
  })

  it('explains what to do when the permission is refused', async () => {
    const { subscribe } = stubPush({ answer: 'denied' })
    const { saved } = render()
    await userEvent.click(await toggle('Freundesanfragen'))
    expect(await screen.findByText('Mitteilungen sind ausgeschaltet')).toBeInTheDocument()
    expect(await toggle('Freundesanfragen')).toBeDisabled()
    expect(await toggle('Freundesanfragen')).not.toBeChecked()
    expect(subscribe).not.toHaveBeenCalled()
    expect(saved).toEqual([])
  })

  it('notices when the permission was given in the settings', async () => {
    const { notification } = stubPush({ permission: 'denied' })
    render()
    expect(await toggle('Wakeup Call')).toBeDisabled()
    notification.permission = 'granted'
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(await toggle('Wakeup Call')).toBeEnabled()
  })

  it.each([
    [false, 'Lege die App zuerst auf deinen Home-Bildschirm'],
    [true, 'iOS-Update nötig'],
  ])('explains missing support on the iPhone (on the home screen: %s)', async (installed, title) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 16_3 like Mac OS X)')
    vi.stubGlobal('matchMedia', () => ({ matches: installed }))
    render()
    expect(await screen.findByText(title)).toBeInTheDocument()
    expect(await toggle('Wakeup Call')).toBeDisabled()
  })

  it('locks the switches when the server has no keys', async () => {
    stubPush()
    render({ publicKey: null })
    expect(await screen.findByText('Gerade nicht verfügbar')).toBeInTheDocument()
    expect(await toggle('Abendreminder')).toBeDisabled()
  })

  it('jumps back and shows an error when saving fails', async () => {
    stubPush()
    render({ saveStatus: 500 })
    await userEvent.click(await toggle('Wakeup Call'))
    expect(await screen.findByText(/Server ist gerade nicht erreichbar/)).toBeInTheDocument()
    expect(await toggle('Wakeup Call')).not.toBeChecked()
  })
})

describe('push messages and the session', () => {
  it('end on this device with the sign-out', async () => {
    const { subscription } = stubPush({ permission: 'granted', subscribed: true })
    render({}, '/account')
    await userEvent.click(await screen.findByRole('button', { name: 'Abmelden' }))
    await waitFor(() => expect(subscription.unsubscribe).toHaveBeenCalled())
  })

  it('open their page in the running app', async () => {
    const { serviceWorker } = stubPush()
    render({}, '/account')
    await screen.findByRole('heading', { name: 'Account' })
    act(() => void serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'open', path: '/account/notifications' } })))
    expect(await screen.findByRole('heading', { name: 'Benachrichtigungen' })).toBeInTheDocument()
  })
})
