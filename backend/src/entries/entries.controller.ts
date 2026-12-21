import { BadRequestException, Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { isValidDay } from './berlin-day.js';
import { updateEntrySchema, type UpdateEntryInput } from './entries.schemas.js';
import { EntriesService, type DayView } from './entries.service.js';

@Controller('entries')
@UseGuards(JwtAuthGuard)
export class EntriesController {
  constructor(private readonly entries: EntriesService) {}

  /** Today's entry of the signed-in user (F2, F4). */
  @Get('today')
  today(@CurrentUser() user: AuthUser): Promise<DayView> {
    return this.entries.getDay(user.id, this.entries.today());
  }

  /** Updates one or more tasks; only for today (F3, F5). */
  @Patch(':date')
  update(
    @CurrentUser() user: AuthUser,
    @Param('date') date: string,
    @Body({ schema: updateEntrySchema }) body: UpdateEntryInput,
  ): Promise<DayView> {
    if (!isValidDay(date)) {
      throw new BadRequestException({ code: 'INVALID_DATE', message: 'Date must be YYYY-MM-DD' });
    }
    return this.entries.update(user.id, date, body);
  }
}
