import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { avatarKey, signedUrlOrNull } from '../storage/photo-keys.js';
import { PHOTO_STORAGE, type PhotoStorage } from '../storage/photo-storage.js';
import { processImage } from './image.js';

/** Profile picture (F9). Visible to others in search and the friends list. */
@Injectable()
export class AvatarService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PHOTO_STORAGE) private readonly storage: PhotoStorage,
  ) {}

  async set(userId: string, upload: Buffer): Promise<{ avatarUrl: string | null }> {
    if (!this.storage.enabled) {
      throw new ServiceUnavailableException({ code: 'STORAGE_DISABLED', message: 'Photo upload is not available' });
    }
    const image = await processImage(upload, 'avatar');
    const key = avatarKey(userId);
    await this.storage.put(key, image, 'image/jpeg');
    const previous = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { avatarKey: true } });
    await this.prisma.user.update({ where: { id: userId }, data: { avatarKey: key } });
    if (previous.avatarKey) await this.storage.delete(previous.avatarKey);
    return { avatarUrl: await signedUrlOrNull(this.storage, key) };
  }

  async remove(userId: string): Promise<{ avatarUrl: null }> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { avatarKey: true } });
    if (user.avatarKey) {
      await this.prisma.user.update({ where: { id: userId }, data: { avatarKey: null } });
      await this.storage.delete(user.avatarKey);
    }
    return { avatarUrl: null };
  }
}
