import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CLOCK, systemClock } from '../common/clock.js';
import { FriendsController } from './friends.controller.js';
import { FriendsService } from './friends.service.js';

@Module({
  imports: [AuthModule],
  controllers: [FriendsController],
  providers: [FriendsService, { provide: CLOCK, useValue: systemClock }],
})
export class FriendsModule {}
