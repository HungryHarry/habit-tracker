import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { hashPassword } from '../src/auth/password.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';
import { migrateTestDatabase, testDatabaseUrl } from './support/test-db.js';

const PASSWORD = 'secret123';

function refreshCookie(res: request.Response): string {
  const cookies = ([] as string[]).concat(res.get('Set-Cookie') ?? []);
  const cookie = cookies.find((c) => c.startsWith('refresh_token='));
  if (!cookie) throw new Error('No refresh cookie set');
  return cookie.split(';')[0];
}

describe.skipIf(!testDatabaseUrl)('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminId: string;

  beforeAll(async () => {
    migrateTestDatabase(testDatabaseUrl!);
    process.env['DATABASE_URL'] = testDatabaseUrl;
    process.env['JWT_ACCESS_SECRET'] ??= 'e2e-secret';

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  }, 120_000);

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE refresh_tokens, friendships, daily_entries, invite_codes, users CASCADE',
    );
    const admin = await prisma.user.create({
      data: { username: 'admin', email: 'admin@example.com', passwordHash: await hashPassword(PASSWORD), role: 'ADMIN' },
    });
    adminId = admin.id;
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = () => request(app.getHttpServer());

  async function createInvite(code = 'TEST-CODE', expiresAt?: Date) {
    await prisma.inviteCode.create({ data: { code, createdById: adminId, expiresAt } });
    return code;
  }

  function register(overrides: Record<string, unknown> = {}) {
    return http()
      .post('/api/auth/register')
      .send({ inviteCode: 'test-code', username: 'kai_90', email: 'kai@example.com', password: PASSWORD, ...overrides });
  }

  async function login(email = 'admin@example.com') {
    const res = await http().post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
    return { accessToken: res.body.accessToken as string, cookie: refreshCookie(res) };
  }

  describe('register', () => {
    it('creates the user, uses up the invite code and starts a session', async () => {
      await createInvite();
      const res = await register().expect(201);

      expect(res.body.user).toMatchObject({ username: 'kai_90', email: 'kai@example.com', role: 'USER' });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(([] as string[]).concat(res.get('Set-Cookie') ?? []).join()).toContain('HttpOnly');

      const invite = await prisma.inviteCode.findUnique({ where: { code: 'TEST-CODE' } });
      expect(invite?.usedById).toBe(res.body.user.id);
    });

    it('rejects an unknown, used or expired invite code', async () => {
      await register({ inviteCode: 'NOPE-NOPE' }).expect(400).expect((r) => expect(r.body.code).toBe('INVALID_INVITE'));

      await createInvite();
      await register().expect(201);
      await register({ username: 'other_user', email: 'other@example.com' })
        .expect(400)
        .expect((r) => expect(r.body.code).toBe('INVALID_INVITE'));

      await createInvite('OLD1-CODE', new Date(Date.now() - 1000));
      await register({ inviteCode: 'OLD1-CODE', username: 'late_user', email: 'late@example.com' }).expect(400);
    });

    it('rejects a taken username or email and keeps the code unused', async () => {
      await createInvite();
      await register({ username: 'admin' }).expect(409).expect((r) => expect(r.body.code).toBe('USERNAME_TAKEN'));
      await register({ email: 'ADMIN@example.com' }).expect(409).expect((r) => expect(r.body.code).toBe('EMAIL_TAKEN'));

      const invite = await prisma.inviteCode.findUnique({ where: { code: 'TEST-CODE' } });
      expect(invite?.usedById).toBeNull();
    });

    it('validates the input', async () => {
      await createInvite();
      await register({ username: 'abc' }).expect(400);
      await register({ password: 'short' }).expect(400);
    });
  });

  describe('login, me, refresh, logout', () => {
    it('logs in and returns the current user', async () => {
      const { accessToken } = await login();
      const me = await http().get('/api/auth/me').set('Authorization', `Bearer ${accessToken}`).expect(200);
      expect(me.body).toMatchObject({ username: 'admin', role: 'ADMIN' });
    });

    it('rejects wrong credentials with the same error', async () => {
      const wrongPassword = await http()
        .post('/api/auth/login')
        .send({ email: 'admin@example.com', password: 'wrong-pass' })
        .expect(401);
      const unknownUser = await http()
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'wrong-pass' })
        .expect(401);
      expect(wrongPassword.body.code).toBe('INVALID_CREDENTIALS');
      expect(unknownUser.body).toEqual(wrongPassword.body);
    });

    it('requires a valid access token for /me', async () => {
      await http().get('/api/auth/me').expect(401);
      await http().get('/api/auth/me').set('Authorization', 'Bearer invalid').expect(401);
    });

    it('rotates the refresh token and detects reuse', async () => {
      const { cookie } = await login();
      const refreshed = await http().post('/api/auth/refresh').set('Cookie', cookie).expect(200);
      const newCookie = refreshCookie(refreshed);
      expect(newCookie).not.toBe(cookie);

      // Reusing the old token long after the rotation revokes every session of the user
      await prisma.refreshToken.updateMany({
        where: { revokedAt: { not: null } },
        data: { revokedAt: new Date(Date.now() - 2 * 60_000) },
      });
      await http().post('/api/auth/refresh').set('Cookie', cookie).expect(401);
      await http().post('/api/auth/refresh').set('Cookie', newCookie).expect(401);
    });

    it('lets a client retry right after a lost rotation (e.g. during a deploy)', async () => {
      const { cookie } = await login();
      const first = await http().post('/api/auth/refresh').set('Cookie', cookie).expect(200);

      // The answer never arrived, so the client sends the old cookie again
      const retry = await http().post('/api/auth/refresh').set('Cookie', cookie).expect(200);
      expect(retry.body.accessToken).toEqual(expect.any(String));

      // Both new sessions keep working; nothing was revoked as theft
      await http().post('/api/auth/refresh').set('Cookie', refreshCookie(first)).expect(200);
      await http().post('/api/auth/refresh').set('Cookie', refreshCookie(retry)).expect(200);
    });

    it('gives parallel refresh requests each a session', async () => {
      const { cookie } = await login();
      const results = await Promise.all([
        http().post('/api/auth/refresh').set('Cookie', cookie),
        http().post('/api/auth/refresh').set('Cookie', cookie),
      ]);
      expect(results.map((r) => r.status)).toEqual([200, 200]);
    });

    it('logout revokes the refresh token', async () => {
      const { cookie } = await login();
      await http().post('/api/auth/logout').set('Cookie', cookie).expect(204);
      await http().post('/api/auth/refresh').set('Cookie', cookie).expect(401);
    });
  });

  describe('invites (admin only)', () => {
    it('lets an admin create and list invite codes', async () => {
      const { accessToken } = await login();
      const created = await http()
        .post('/api/invites')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(201);
      expect(created.body).toMatchObject({ status: 'open', usedBy: null });

      const list = await http().get('/api/invites').set('Authorization', `Bearer ${accessToken}`).expect(200);
      expect(list.body).toHaveLength(1);
      expect(list.body[0].code).toBe(created.body.code);
    });

    it('forbids normal users', async () => {
      await createInvite();
      const res = await register().expect(201);
      await http()
        .post('/api/invites')
        .set('Authorization', `Bearer ${res.body.accessToken}`)
        .send({})
        .expect(403);
    });
  });
});
