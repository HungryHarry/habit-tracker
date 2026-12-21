import { apiRequest } from '../lib/api'

export type Invite = {
  code: string
  status: 'open' | 'used' | 'expired'
  usedBy: string | null
  expiresAt: string | null
  createdAt: string
}

export const invitesApi = {
  /** Admin only: creates a single-use code (valid 14 days by default). */
  create: () => apiRequest<Invite>('/api/invites', { method: 'POST', body: JSON.stringify({}) }),
}
