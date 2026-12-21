import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CLOCK, systemClock } from '../common/clock.js';
import { EntriesController } from './entries.controller.js';
import { EntriesService } from './entries.service.js';

@Module({
  imports: [AuthModule],
  controllers: [EntriesController],
  providers: [EntriesService, { provide: CLOCK, useValue: systemClock }],
})
export class EntriesModule {}
