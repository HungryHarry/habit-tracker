import { INestApplication, RequestMethod, StandardSchemaValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';

/** Shared app setup for main.ts and the e2e tests. */
export function setupApp(app: INestApplication): void {
  app.setGlobalPrefix('api', { exclude: [{ path: 'health', method: RequestMethod.GET }] });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.use(cookieParser());
}
