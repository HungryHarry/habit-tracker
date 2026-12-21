import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { setupApp } from './setup-app.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  setupApp(app);
  if (process.env.TRUST_PROXY === 'true') {
    // Behind Vercel and Render: take the client IP from X-Forwarded-For, so the
    // rate limits count per user instead of per proxy (ADR-10).
    app.set('trust proxy', true);
  }
  // Only needed when the frontend calls the API from another origin (local
  // development without the Vite proxy); in production both share one domain.
  app.enableCors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:5173', credentials: true });
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
