import type { ConfigService } from '@nestjs/config';
import { createPhotoStorage } from './storage.module.js';

const config = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key], getOrThrow: (key: string) => values[key] }) as unknown as ConfigService;

describe('createPhotoStorage', () => {
  it('is disabled without configuration', () => {
    expect(createPhotoStorage(config({})).enabled).toBe(false);
  });

  it('uses S3 when everything is set', () => {
    const storage = createPhotoStorage(
      config({
        STORAGE_ENDPOINT: 'https://storage.example',
        STORAGE_REGION: 'eu-central-1',
        STORAGE_BUCKET: 'photos',
        STORAGE_ACCESS_KEY_ID: 'id',
        STORAGE_SECRET_ACCESS_KEY: 'secret',
      }),
    );
    expect(storage.enabled).toBe(true);
  });
});
