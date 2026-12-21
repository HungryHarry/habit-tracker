import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

/** Reads the optional `?schema=` parameter, which Prisma Migrate also uses. */
export function schemaFromUrl(connectionString: string): string | undefined {
  try {
    return new URL(connectionString).searchParams.get('schema') ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * Database access via Prisma. Connects lazily on the first query, so the
 * health check does not wake the database (see ADR-5).
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: ConfigService) {
    const connectionString = config.getOrThrow<string>('DATABASE_URL');
    super({ adapter: new PrismaPg({ connectionString }, { schema: schemaFromUrl(connectionString) }) });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
