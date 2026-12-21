import type { PhotoStorage } from './photo-storage.js';

/** In-memory storage for tests. */
export class MemoryPhotoStorage implements PhotoStorage {
  readonly enabled = true;
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();

  put(key: string, body: Buffer, contentType: string): Promise<void> {
    this.objects.set(key, { body, contentType });
    return Promise.resolve();
  }

  signedUrl(key: string): Promise<string> {
    return Promise.resolve(`https://storage.test/${key}?signature=test`);
  }

  delete(key: string): Promise<void> {
    this.objects.delete(key);
    return Promise.resolve();
  }

  deletePrefix(prefix: string): Promise<void> {
    for (const key of this.objects.keys()) {
      if (key.startsWith(prefix)) this.objects.delete(key);
    }
    return Promise.resolve();
  }
}

/** Used when no storage is configured: the app runs, uploads answer 503. */
export class DisabledPhotoStorage implements PhotoStorage {
  readonly enabled = false;

  put(): Promise<void> {
    return Promise.reject(new Error('Photo storage is not configured'));
  }

  signedUrl(): Promise<string> {
    return Promise.reject(new Error('Photo storage is not configured'));
  }

  delete(): Promise<void> {
    return Promise.resolve();
  }

  deletePrefix(): Promise<void> {
    return Promise.resolve();
  }
}
