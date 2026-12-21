import { Controller, Get } from '@nestjs/common';

export type HealthResponse = { status: 'ok' };

/**
 * Liveness check for hosting and the keep-alive job. Deliberately does not
 * touch the database (see ADR-5).
 */
@Controller('health')
export class HealthController {
  @Get()
  check(): HealthResponse {
    return { status: 'ok' };
  }
}
