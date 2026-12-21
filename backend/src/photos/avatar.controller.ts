import { Controller, Delete, Put, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { AvatarService } from './avatar.service.js';
import { photoUpload, requireFile } from './upload.js';

@Controller('account/avatar')
@UseGuards(JwtAuthGuard)
export class AvatarController {
  constructor(private readonly avatars: AvatarService) {}

  /** Uploads the profile picture as multipart field `photo` (max. 10 MB). */
  @Put()
  @UseInterceptors(FileInterceptor('photo', photoUpload))
  set(@CurrentUser() user: AuthUser, @UploadedFile() file: Express.Multer.File | undefined) {
    return this.avatars.set(user.id, requireFile(file));
  }

  @Delete()
  remove(@CurrentUser() user: AuthUser) {
    return this.avatars.remove(user.id);
  }
}
