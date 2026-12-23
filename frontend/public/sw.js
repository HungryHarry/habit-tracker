// Service worker for push messages (ADR-17). It has no fetch handler on
// purpose: nothing is cached, so a deploy is visible right away.

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let message = {}
  try {
    message = event.data?.json() ?? {}
  } catch {
    // Every push must show something, otherwise iOS withdraws the permission
  }
  event.waitUntil(
    self.registration.showNotification(message.title ?? 'Five Habits', {
      body: message.body ?? '',
      icon: '/icon-192.png',
      data: { url: message.url ?? '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url ?? '/', self.location.origin).href
  event.waitUntil(open(url))
})

/** Brings the open app to the front and shows the page there, or starts the app. */
async function open(url) {
  const [client] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  if (!client) return self.clients.openWindow(url)
  client.postMessage({ type: 'open', path: new URL(url).pathname })
  await client.focus()
}
