import type { ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { CronGuard } from './cron.guard.js';

describe('CronGuard', () => {
  const check = (secret: string | undefined, authorization?: string) =>
    new CronGuard({ get: () => secret } as unknown as ConfigService).canActivate({
      switchToHttp: () => ({ getRequest: () => ({ headers: { authorization } }) }),
    } as unknown as ExecutionContext);

  it('needs the secret', () => {
    expect(check('s3cret', 'Bearer s3cret')).toBe(true);
    expect(() => check('s3cret', 'Bearer wrong')).toThrow();
    expect(() => check('s3cret')).toThrow();
  });

  it('lets nobody in without a configured secret', () => {
    expect(() => check(undefined, 'Bearer undefined')).toThrow();
    expect(() => check('', 'Bearer ')).toThrow();
  });
});
