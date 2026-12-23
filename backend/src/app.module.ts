import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { EntriesModule } from './entries/entries.module.js';
import { FriendsModule } from './friends/friends.module.js';
import { HabitsModule } from './habits/habits.module.js';
import { HealthController } from './health/health.controller.js';
import { InvitesModule } from './invites/invites.module.js';
import { PhotosModule } from './photos/photos.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { PushModule } from './push/push.module.js';
import { StorageModule } from './storage/storage.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    PrismaModule,
    StorageModule,
    AuthModule,
    InvitesModule,
    EntriesModule,
    FriendsModule,
    HabitsModule,
    PhotosModule,
    PushModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
