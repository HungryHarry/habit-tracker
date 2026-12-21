/**
 * Creates the first admin account (or promotes an existing user to admin).
 * Usage: npm run admin:create
 * The password is typed into the terminal and never stored in plain text.
 */
import { emailSchema, newPasswordSchema, usernameSchema } from '../auth/auth.schemas.js';
import { hashPassword } from '../auth/password.js';
import { ask, askHidden, createPrisma } from './cli-utils.js';

async function main(): Promise<void> {
  const prisma = createPrisma();
  try {
    const username = usernameSchema.parse(await ask('Username (4-20, a-z 0-9 . _): '));
    const email = emailSchema.parse(await ask('Email: '));

    const existing = await prisma.user.findFirst({ where: { OR: [{ username }, { email }] } });
    if (existing) {
      if (existing.username !== username || existing.email !== email) {
        throw new Error('Username or email already belongs to another account');
      }
      await prisma.user.update({ where: { id: existing.id }, data: { role: 'ADMIN' } });
      console.log(`User "${username}" is now an admin.`);
      return;
    }

    const password = newPasswordSchema.parse(await askHidden('Password (min. 8): '));
    if ((await askHidden('Repeat password: ')) !== password) throw new Error('Passwords do not match');

    await prisma.user.create({
      data: { username, email, passwordHash: await hashPassword(password), role: 'ADMIN' },
    });
    console.log(`Admin "${username}" created.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
