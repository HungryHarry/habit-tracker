import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { hashPassword, verifyPassword } from '../src/auth/password.js';
import { TokensService } from '../src/auth/tokens.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';
import { migrateTestDatabase, testDatabaseUrl } from './support/test-db.js';

const PASSWORD = 'secret123';

describe.skipIf(!testDatabaseUrl)('Account (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let tokens: TokensService;
  let kaiId: string;
  let nicoId: string;
  let accessToken: string;
  let otherDeviceCookie: string;

  beforeAll(async () => {
    migrateTestDatabase(testDatabaseUrl!);
    process.env['DATABASE_URL'] = testDatabaseUrl;
    process.env['JWT_ACCESS_SECRET'] ??= 'e2e-secret';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    tokens = app.get(TokensService);
  }, 120_000);

  beforeEach(async () => {
    await prisma.$executeRawUnsafe('TRUNCATE TABLE refresh_tokens, friendships, daily_entries, invite_codes, users CASCADE');
    const passwordHash = await hashPassword(PASSWORD);
    kaiId = (await prisma.user.create({ data: { username: 'kai', email: 'kai@example.com', passwordHash } })).id;
    nicoId = (await prisma.user.create({ data: { username: 'nico', email: 'nico@example.com', passwordHash } })).id;
    // Signed directly, so the login rate limit does not get in the way
    accessToken = await tokens.signAccessToken({ sub: kaiId, username: 'kai', role: 'USER' });
    otherDeviceCookie = `refresh_token=${(await tokens.createRefreshToken(kaiId)).token}`;
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = () => ({ Authorization: `Bearer ${accessToken}` });

  describe('dark mode', () => {
    it('is off at first and is saved for the account', async () => {
      const before = await http().get('/api/auth/me').set(auth()).expect(200);
      expect(before.body.darkMode).toBe(false);

      const res = await http().patch('/api/auth/me').set(auth()).send({ darkMode: true }).expect(200);
      expect(res.body).toEqual({ darkMode: true });

      // Another device gets it with its next session, other users keep theirs
      const session = await http().post('/api/auth/refresh').set('Cookie', otherDeviceCookie).expect(200);
      expect(session.body.user.darkMode).toBe(true);
      expect((await prisma.user.findUniqueOrThrow({ where: { id: nicoId } })).darkMode).toBe(false);
    });

    it('needs a sign-in and accepts nothing but the setting', async () => {
      await http().patch('/api/auth/me').send({ darkMode: true }).expect(401);
      await http().patch('/api/auth/me').set(auth()).send({ darkMode: 'yes' }).expect(400);
      await http().patch('/api/auth/me').set(auth()).send({ darkMode: true, role: 'ADMIN' }).expect(400);
      expect(await prisma.user.findUniqueOrThrow({ where: { id: kaiId } })).toMatchObject({ role: 'USER', darkMode: false });
    });
  });

  describe('change password', () => {
    it('needs the current password', async () => {
      const res = await http()
        .put('/api/auth/password')
        .set(auth())
        .send({ currentPassword: 'wrong-pass', newPassword: 'new-secret-1' })
        .expect(403);
      expect(res.body.code).toBe('WRONG_PASSWORD');
    });

    it('saves the new password, signs out other devices and keeps this one signed in', async () => {
      const res = await http()
        .put('/api/auth/password')
        .set(auth())
        .send({ currentPassword: PASSWORD, newPassword: 'new-secret-1' })
        .expect(200);
      expect(res.body.accessToken).toEqual(expect.any(String));
      const newCookie = ([] as string[]).concat(res.get('Set-Cookie') ?? []).find((c) => c.startsWith('refresh_token='));
      expect(newCookie).toBeDefined();

      const user = await prisma.user.findUniqueOrThrow({ where: { id: kaiId } });
      await expect(verifyPassword(user.passwordHash, 'new-secret-1')).resolves.toBe(true);

      await http().post('/api/auth/refresh').set('Cookie', otherDeviceCookie).expect(401);
      await http().post('/api/auth/refresh').set('Cookie', newCookie!.split(';')[0]).expect(200);
    });

    it('validates the new password', async () => {
      await http().put('/api/auth/password').set(auth()).send({ currentPassword: PASSWORD, newPassword: 'short' }).expect(400);
    });

    it('requires sign-in', async () => {
      await http().put('/api/auth/password').send({ currentPassword: PASSWORD, newPassword: 'new-secret-1' }).expect(401);
    });
  });

  describe('delete account', () => {
    it('keeps the account when the password is wrong', async () => {
      await http().delete('/api/auth/account').set(auth()).send({ password: 'wrong-pass' }).expect(403);
      expect(await prisma.user.count({ where: { id: kaiId } })).toBe(1);
    });

    it('deletes the user with entries, friendships and sessions', async () => {
      await prisma.dailyEntry.create({ data: { userId: kaiId, date: new Date('2026-12-21T00:00:00Z'), pagesRead: 5 } });
      await prisma.friendship.create({ data: { requesterId: kaiId, addresseeId: nicoId, status: 'ACCEPTED' } });

      await http().delete('/api/auth/account').set(auth()).send({ password: PASSWORD }).expect(204);

      expect(await prisma.user.count({ where: { id: kaiId } })).toBe(0);
      expect(await prisma.dailyEntry.count({ where: { userId: kaiId } })).toBe(0);
      expect(await prisma.friendship.count()).toBe(0);
      expect(await prisma.refreshToken.count({ where: { userId: kaiId } })).toBe(0);
      expect(await prisma.user.count({ where: { id: nicoId } })).toBe(1);
      await http().post('/api/auth/refresh').set('Cookie', otherDeviceCookie).expect(401);
    });
  });
});
