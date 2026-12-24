import { apiRequest } from '../lib/api'
import type { DayHabit, SharedValues } from '../today/entries-api'

export type Relation = 'none' | 'requested' | 'incoming' | 'friend'

export type SearchResult = { username: string; avatarUrl: string | null; relation: Relation }
export type SearchResponse = { exact: SearchResult | null; similar: SearchResult[] }

export type Friend = { username: string; avatarUrl: string | null; completedCount: number; done: boolean }
/** What a friend did today. Photos are private, so there is never a link to one. */
export type FriendDay = Friend & { date: string; habits: DayHabit[]; entry: SharedValues }
export type IncomingRequest = { id: string; username: string; avatarUrl: string | null }
export type FriendsOverview = { friends: Friend[]; incoming: IncomingRequest[] }

export const MIN_SEARCH_LENGTH = 3
export const FRIENDS_QUERY_KEY = ['friends']
export const friendDayQueryKey = (username: string) => ['friends', 'day', username]

export const friendsApi = {
  overview: () => apiRequest<FriendsOverview>('/api/friends'),
  day: (username: string) => apiRequest<FriendDay>(`/api/friends/${encodeURIComponent(username)}`),
  search: (term: string) => apiRequest<SearchResponse>(`/api/users/search?q=${encodeURIComponent(term)}`),
  request: (username: string) =>
    apiRequest<{ relation: Relation }>('/api/friends/requests', { method: 'POST', body: JSON.stringify({ username }) }),
  remove: (username: string) => apiRequest<void>(`/api/friends/${encodeURIComponent(username)}`, { method: 'DELETE' }),
  accept: (id: string) => apiRequest<void>(`/api/friends/requests/${id}/accept`, { method: 'POST' }),
  decline: (id: string) => apiRequest<void>(`/api/friends/requests/${id}/decline`, { method: 'POST' }),
}
