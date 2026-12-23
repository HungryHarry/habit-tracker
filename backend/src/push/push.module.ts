import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module.js';
import { CLOCK, systemClock } from '../common/clock.js';
import { createPushSender, PUSH_SENDER } from './push-sender.js';
import { PushController } from './push.controller.js';
import { PushService } from './push.service.js';

@Module({
  imports: [AuthModule],
  controllers: [PushController],
  providers: [
    PushService,
    { provide: CLOCK, useValue: systemClock },
    { provide: PUSH_SENDER, inject: [ConfigService], useFactory: createPushSender },
  ],
  exports: [PushService],
})
export class PushModule {}
