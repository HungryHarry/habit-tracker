/** Injection token for the photo storage. */
export const PHOTO_STORAGE = Symbol('PHOTO_STORAGE');

/**
 * Where photos live. Behind this interface so the provider can change
 * (Neon Object Storage today, any S3-compatible store tomorrow; see ADR-9).
 */
export interface PhotoStorage {
  /** False when no storage is configured (uploads are then refused with 503). */
  readonly enabled: boolean;
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Short-lived link for one private object. */
  signedUrl(key: string): Promise<string>;
  delete(key: string): Promise<void>;
  /** Deletes every object whose key starts with `prefix`. */
  deletePrefix(prefix: string): Promise<void>;
}
