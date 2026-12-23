import { Body, Controller, HttpCode, Post, Put, UseGuards } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CronGuard } from './cron.guard.js';
import { readDeviceSchema, saveDeviceSchema, type ReadDeviceInput, type SaveDeviceInput } from './push.schemas.js';
import { PushService, type DeviceView, type ReminderRun } from './push.service.js';

/** Push messages per device (F18). */
@Controller('push')
export class PushController {
  constructor(private readonly push: PushService) {}

  /** Settings of the asking device. POST, so its address does not end up in URLs and logs. */
  @Post('device')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  device(@CurrentUser() user: AuthUser, @Body({ schema: readDeviceSchema }) body: ReadDeviceInput): Promise<DeviceView> {
    return this.push.device(user.id, body.endpoint);
  }

  @Put('device')
  @UseGuards(JwtAuthGuard)
  saveDevice(@CurrentUser() user: AuthUser, @Body({ schema: saveDeviceSchema }) body: SaveDeviceInput): Promise<DeviceView> {
    return this.push.saveDevice(user.id, body);
  }

  /** Called every full hour by the cron job (docs/DEPLOYMENT.md). */
  @Post('reminders')
  @HttpCode(200)
  @UseGuards(CronGuard)
  sendReminders(): Promise<ReminderRun> {
    return this.push.sendReminders();
  }
}
