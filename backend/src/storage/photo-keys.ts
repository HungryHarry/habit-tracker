import { randomUUID } from 'node:crypto';
import type { PhotoStorage } from './photo-storage.js';

/** All objects of a user live under one prefix, so deleting the account removes them all. */
export function userPrefix(userId: string): string {
  return `users/${userId}/`;
}

/** A new key per upload, so links to an old version never show the new one. */
export function dailyPhotoKey(userId: string, date: string): string {
  return `${userPrefix(userId)}daily/${date}-${randomUUID()}.jpg`;
}

export function avatarKey(userId: string): string {
  return `${userPrefix(userId)}avatar/${randomUUID()}.jpg`;
}

/** Signed link for a stored key, or null when there is none or storage is off. */
export async function signedUrlOrNull(storage: PhotoStorage, key: string | null): Promise<string | null> {
  if (!key || !storage.enabled) return null;
  return storage.signedUrl(key);
}
