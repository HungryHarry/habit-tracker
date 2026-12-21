/**
 * Creates an invite code as an admin from the terminal (fallback; admins
 * normally use Account → Einladungscode in the app).
 * Usage: npm run invite:create -- <admin-username> [days valid, default 14]
 */
import { generateInviteCode } from '../invites/invite-code.js';
import { createPrisma } from './cli-utils.js';

async function main(): Promise<void> {
  const [username, daysArg] = process.argv.slice(2);
  if (!username) throw new Error('Usage: npm run invite:create -- <admin-username> [days]');
  const days = Number(daysArg ?? 14);
  if (!Number.isInteger(days) || days < 1 || days > 90) throw new Error('Days must be 1-90');

  const prisma = createPrisma();
  try {
    const admin = await prisma.user.findUnique({ where: { username } });
    if (admin?.role !== 'ADMIN') throw new Error(`"${username}" is not an admin`);
    const invite = await prisma.inviteCode.create({
      data: {
        code: generateInviteCode(),
        createdById: admin.id,
        expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
      },
    });
    console.log(`Invite code: ${invite.code} (valid ${days} days)`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
