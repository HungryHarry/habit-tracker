/** Everything about push messages that depends on the browser and this device. */

/**
 * - `install`: iOS only allows push for apps on the home screen
 * - `outdated`: on the home screen, but iOS is older than 16.4
 * - `denied`: the user (or the system) has blocked notifications
 */
export type PushSupport = 'ready' | 'install' | 'outdated' | 'unsupported' | 'denied'

export function isIos(): boolean {
  // iPads pretend to be a Mac, but have a touch screen
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
}

function isInstalled(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}

export function pushSupport(): PushSupport {
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
    if (!isIos()) return 'unsupported'
    return isInstalled() ? 'outdated' : 'install'
  }
  return Notification.permission === 'denied' ? 'denied' : 'ready'
}

/** Push subscription of this device, if there is one. Does not ask for permission. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator && 'PushManager' in window)) return null
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

/**
 * Asks for permission if the user was not asked yet. Must be called directly in
 * the click handler, before anything else is awaited: otherwise iOS does not
 * show the question.
 */
export async function askPermission(): Promise<boolean> {
  if (!('Notification' in window)) return false
  return (await Notification.requestPermission()) === 'granted'
}

export async function subscribe(publicKey: string): Promise<PushSubscription> {
  await navigator.serviceWorker.register('/sw.js')
  const { pushManager } = await navigator.serviceWorker.ready
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })
}

/**
 * Ends push messages on this device (sign-out). The server notices with the
 * next message that the address is gone and deletes it.
 */
export async function unsubscribe(): Promise<void> {
  try {
    await (await currentSubscription())?.unsubscribe()
  } catch {
    // Signing out must always work
  }
}
