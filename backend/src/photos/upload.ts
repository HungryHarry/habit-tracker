import { BadRequestException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface.js';
import { MAX_UPLOAD_BYTES } from './image.js';

/** Multer options for photo uploads: in memory, one file, max. 10 MB. */
export const photoUpload: MulterOptions = {
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
};

export function requireFile(file: Express.Multer.File | undefined): Buffer {
  if (!file) {
    throw new BadRequestException({ code: 'MISSING_FILE', message: 'Send the image as multipart field "photo"' });
  }
  return file.buffer;
}
