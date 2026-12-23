import { apiRequest } from '../lib/api'

export type PushSettings = {
  wakeup: boolean
  /** Full hour in Europe/Berlin */
  wakeupHour: number
  evening: boolean
  eveningHour: number
  friendRequests: boolean
}

export type HourRange = { min: number; max: number }

export type DeviceView = {
  /** Key for the push subscription; null when the server cannot send push messages */
  publicKey: string | null
  hours: { wakeup: HourRange; evening: HourRange }
  settings: PushSettings
}

export const pushApi = {
  device: (endpoint: string | null) =>
    apiRequest<DeviceView>('/api/push/device', { method: 'POST', body: JSON.stringify({ endpoint }) }),
  saveDevice: (subscription: PushSubscription, settings: PushSettings) => {
    const { endpoint, keys } = subscription.toJSON()
    return apiRequest<DeviceView>('/api/push/device', {
      method: 'PUT',
      body: JSON.stringify({ subscription: { endpoint, keys: { p256dh: keys?.p256dh, auth: keys?.auth } }, settings }),
    })
  },
}
