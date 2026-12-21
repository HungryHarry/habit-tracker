import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DisabledPhotoStorage } from './memory-photo-storage.js';
import { PHOTO_STORAGE, type PhotoStorage } from './photo-storage.js';
import { S3PhotoStorage } from './s3-photo-storage.js';

const REQUIRED = ['STORAGE_ENDPOINT', 'STORAGE_REGION', 'STORAGE_BUCKET', 'STORAGE_ACCESS_KEY_ID', 'STORAGE_SECRET_ACCESS_KEY'];

export function createPhotoStorage(config: ConfigService): PhotoStorage {
  const missing = REQUIRED.filter((name) => !config.get<string>(name));
  if (missing.length > 0) {
    new Logger('StorageModule').warn(`Photo storage disabled, missing: ${missing.join(', ')}`);
    return new DisabledPhotoStorage();
  }
  return new S3PhotoStorage({
    endpoint: config.getOrThrow('STORAGE_ENDPOINT'),
    region: config.getOrThrow('STORAGE_REGION'),
    bucket: config.getOrThrow('STORAGE_BUCKET'),
    accessKeyId: config.getOrThrow('STORAGE_ACCESS_KEY_ID'),
    secretAccessKey: config.getOrThrow('STORAGE_SECRET_ACCESS_KEY'),
    urlTtlSeconds: Number(config.get('STORAGE_URL_TTL_SECONDS') ?? 3600),
  });
}

@Global()
@Module({
  providers: [{ provide: PHOTO_STORAGE, inject: [ConfigService], useFactory: createPhotoStorage }],
  exports: [PHOTO_STORAGE],
})
export class StorageModule {}
