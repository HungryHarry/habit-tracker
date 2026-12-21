import { Prisma } from '../generated/prisma/client.js';

/** True when a Prisma error is a unique constraint violation (P2002). */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
