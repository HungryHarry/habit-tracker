import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { photoUpload, requireFile } from '../photos/upload.js';
import { isValidDay } from './berlin-day.js';
import { updateEntrySchema, type UpdateEntryInput } from './entries.schemas.js';
import { EntriesService, type DayView, type HistoryView, type PhotosView } from './entries.service.js';

@Controller('entries')
@UseGuards(JwtAuthGuard)
export class EntriesController {
  constructor(private readonly entries: EntriesService) {}

  /** Today's entry of the signed-in user (F2, F4). */
  @Get('today')
  today(@CurrentUser() user: AuthUser): Promise<DayView> {
    return this.entries.getDay(user.id, this.entries.today());
  }

  /** Calendar data, counters and weights for the stats tab. Declared before `:date`. */
  @Get('history')
  history(@CurrentUser() user: AuthUser): Promise<HistoryView> {
    return this.entries.history(user.id);
  }

  /** Links to all daily photos for the slideshow (F16). Declared before `:date`. */
  @Get('photos')
  photos(@CurrentUser() user: AuthUser): Promise<PhotosView> {
    return this.entries.photos(user.id);
  }

  /** Deletes all entries and photos and makes today DAY 1 (F12). Declared before `:date`. */
  @Post('reset')
  @HttpCode(204)
  reset(@CurrentUser() user: AuthUser): Promise<void> {
    return this.entries.reset(user.id);
  }

  /** A past day since DAY 1, read-only (or today). */
  @Get(':date')
  day(@CurrentUser() user: AuthUser, @Param('date') date: string): Promise<DayView> {
    assertValidDay(date);
    return this.entries.getDay(user.id, date);
  }

  /** Updates one or more tasks; only for today (F3, F5). */
  @Patch(':date')
  update(
    @CurrentUser() user: AuthUser,
    @Param('date') date: string,
    @Body({ schema: updateEntrySchema }) body: UpdateEntryInput,
  ): Promise<DayView> {
    assertValidDay(date);
    return this.entries.update(user.id, date, body);
  }

  /** Uploads today's photo as multipart field `photo` (max. 10 MB). */
  @Put(':date/photo')
  @UseInterceptors(FileInterceptor('photo', photoUpload))
  setPhoto(
    @CurrentUser() user: AuthUser,
    @Param('date') date: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<DayView> {
    assertValidDay(date);
    return this.entries.setPhoto(user.id, date, requireFile(file));
  }

  @Delete(':date/photo')
  removePhoto(@CurrentUser() user: AuthUser, @Param('date') date: string): Promise<DayView> {
    assertValidDay(date);
    return this.entries.removePhoto(user.id, date);
  }
}

function assertValidDay(date: string): void {
  if (!isValidDay(date)) {
    throw new BadRequestException({ code: 'INVALID_DATE', message: 'Date must be YYYY-MM-DD' });
  }
}
