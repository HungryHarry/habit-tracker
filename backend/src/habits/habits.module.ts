import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CLOCK, systemClock } from '../common/clock.js';
import { HabitsController } from './habits.controller.js';
import { HabitsService } from './habits.service.js';

@Module({
  imports: [AuthModule],
  controllers: [HabitsController],
  providers: [HabitsService, { provide: CLOCK, useValue: systemClock }],
  exports: [HabitsService],
})
export class HabitsModule {}
