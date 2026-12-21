import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';

export type ImageKind = 'daily' | 'avatar';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const SIZES: Record<ImageKind, { width: number; height: number; fit: 'inside' | 'cover' }> = {
  daily: { width: 1600, height: 1600, fit: 'inside' },
  avatar: { width: 400, height: 400, fit: 'cover' },
};

/**
 * Turns an uploaded image into a small JPEG. Applies the camera rotation and
 * drops all metadata (EXIF, including GPS location).
 */
export async function processImage(input: Buffer, kind: ImageKind): Promise<Buffer> {
  const size = SIZES[kind];
  try {
    return await sharp(input, { failOn: 'error', limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width: size.width, height: size.height, fit: size.fit, withoutEnlargement: kind === 'daily' })
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer();
  } catch {
    throw new BadRequestException({
      code: 'UNSUPPORTED_IMAGE',
      message: 'The file is not a supported image (JPEG, PNG, WebP or AVIF)',
    });
  }
}
