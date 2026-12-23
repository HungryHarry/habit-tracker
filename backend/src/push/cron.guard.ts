import { createHash, timingSafeEqual } from 'node:crypto';
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Lets only the cron job in: `Authorization: Bearer <CRON_SECRET>`. Without a secret nobody gets in. */
@Injectable()
export class CronGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const secret = this.config.get<string>('CRON_SECRET');
    const header = context.switchToHttp().getRequest<Request>().headers.authorization ?? '';
    // Hashed, because timingSafeEqual needs the same length
    if (secret && timingSafeEqual(digest(header), digest(`Bearer ${secret}`))) return true;
    throw new UnauthorizedException({ code: 'INVALID_CRON_SECRET', message: 'Cron secret is missing or wrong' });
  }
}
