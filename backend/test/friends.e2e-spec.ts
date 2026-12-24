import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { hashPassword } from '../src/auth/password.js';
import { TokensService } from '../src/auth/tokens.service.js';
import { CLOCK } from '../src/common/clock.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';
import { migrateTestDatabase, testDatabaseUrl } from './support/test-db.js';

const NOW = new Date('2026-12-21T12:00:00Z');

describe.skipIf(!testDatabaseUrl)('Friends (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tokens: Record<string, string> = {};
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    migrateTestDatabase(testDatabaseUrl!);
    process.env['DATABASE_URL'] = testDatabaseUrl;
    process.env['JWT_ACCESS_SECRET'] ??= 'e2e-secret';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CLOCK)
      .useValue(() => NOW)
      .compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  }, 120_000);

  beforeEach(async () => {
    await prisma.$executeRawUnsafe('TRUNCATE TABLE refresh_tokens, friendships, daily_entries, invite_codes, users CASCADE');
    const passwordHash = await hashPassword('secret123');
    for (const name of ['kai', 'nico', 'nicole', 'dominico', 'lena']) {
      const user = await prisma.user.create({ data: { username: name, email: `${name}@example.com`, passwordHash } });
      ids[name] = user.id;
    }
    // Signed directly, so the login rate limit does not get in the way
    const tokenService = app.get(TokensService);
    for (const name of ['kai', 'nico', 'lena']) {
      tokens[name] = await tokenService.signAccessToken({ sub: ids[name], username: name, role: 'USER' });
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = () => request(app.getHttpServer());
  const as = (name: string) => ({ Authorization: `Bearer ${tokens[name]}` });

  async function befriend(a: string, b: string) {
    await http().post('/api/friends/requests').set(as(a)).send({ username: b }).expect(201);
    await http().post('/api/friends/requests').set(as(b)).send({ username: a }).expect(201);
  }

  describe('search', () => {
    it('returns the exact match first and similar names, never emails', async () => {
      const res = await http().get('/api/users/search').query({ q: 'NICO' }).set(as('kai')).expect(200);
      expect(res.body.exact).toEqual({ username: 'nico', avatarUrl: null, relation: 'none' });
      expect(res.body.similar.map((u: { username: string }) => u.username)).toEqual(['nicole', 'dominico']);
      expect(JSON.stringify(res.body)).not.toContain('@example.com');
    });

    it('rejects terms shorter than 3 characters and excludes the user', async () => {
      await http().get('/api/users/search').query({ q: 'ni' }).set(as('kai')).expect(400);
      const res = await http().get('/api/users/search').query({ q: 'kai' }).set(as('kai')).expect(200);
      expect(res.body).toEqual({ exact: null, similar: [] });
    });

    it('requires sign-in', async () => {
      await http().get('/api/users/search').query({ q: 'nico' }).expect(401);
    });
  });

  describe('requests', () => {
    it('sends, shows and accepts a request', async () => {
      const sent = await http().post('/api/friends/requests').set(as('kai')).send({ username: 'nico' }).expect(201);
      expect(sent.body).toEqual({ relation: 'requested' });

      const search = await http().get('/api/users/search').query({ q: 'nico' }).set(as('kai')).expect(200);
      expect(search.body.exact.relation).toBe('requested');

      const nicoView = await http().get('/api/friends').set(as('nico')).expect(200);
      expect(nicoView.body.incoming).toEqual([{ id: expect.any(String), username: 'kai', avatarUrl: null }]);

      await http().post(`/api/friends/requests/${nicoView.body.incoming[0].id}/accept`).set(as('nico')).expect(204);
      const kaiView = await http().get('/api/friends').set(as('kai')).expect(200);
      expect(kaiView.body.friends).toEqual([{ username: 'nico', avatarUrl: null, completedCount: 0, done: false }]);
    });

    it('accepts automatically when both asked each other', async () => {
      await http().post('/api/friends/requests').set(as('kai')).send({ username: 'nico' }).expect(201);
      const res = await http().post('/api/friends/requests').set(as('nico')).send({ username: 'kai' }).expect(201);
      expect(res.body).toEqual({ relation: 'friend' });
      await http().post('/api/friends/requests').set(as('kai')).send({ username: 'nico' }).expect(409);
    });

    it('keeps a declined request private and lets only the addressee respond', async () => {
      await http().post('/api/friends/requests').set(as('kai')).send({ username: 'nico' }).expect(201);
      const { body } = await http().get('/api/friends').set(as('nico')).expect(200);
      const id = body.incoming[0].id;

      await http().post(`/api/friends/requests/${id}/accept`).set(as('lena')).expect(404);
      await http().post(`/api/friends/requests/${id}/decline`).set(as('nico')).expect(204);

      const search = await http().get('/api/users/search').query({ q: 'nico' }).set(as('kai')).expect(200);
      expect(search.body.exact.relation).toBe('requested');
      const nicoAfter = await http().get('/api/friends').set(as('nico')).expect(200);
      expect(nicoAfter.body.incoming).toEqual([]);
    });

    it('rejects unknown users and requests to oneself', async () => {
      await http().post('/api/friends/requests').set(as('kai')).send({ username: 'nobody' }).expect(404);
      await http().post('/api/friends/requests').set(as('kai')).send({ username: 'kai' }).expect(400);
    });
  });

  describe('remove', () => {
    it('ends the friendship for both sides, whoever sent the request', async () => {
      await befriend('kai', 'nico');
      await befriend('lena', 'kai');
      await http().delete('/api/friends/nico').set(as('kai')).expect(204);
      await http().delete('/api/friends/lena').set(as('kai')).expect(204);

      for (const name of ['kai', 'nico', 'lena']) {
        const res = await http().get('/api/friends').set(as(name)).expect(200);
        expect(res.body).toEqual({ friends: [], incoming: [] });
      }
      const search = await http().get('/api/users/search').query({ q: 'kai' }).set(as('nico')).expect(200);
      expect(search.body.exact.relation).toBe('none');
    });

    it('leaves other friendships alone and allows a new request', async () => {
      await befriend('kai', 'nico');
      await befriend('kai', 'lena');
      await befriend('nico', 'lena');
      await http().delete('/api/friends/nico').set(as('kai')).expect(204);

      const kaiView = await http().get('/api/friends').set(as('kai')).expect(200);
      expect(kaiView.body.friends.map((f: { username: string }) => f.username)).toEqual(['lena']);
      const nicoView = await http().get('/api/friends').set(as('nico')).expect(200);
      expect(nicoView.body.friends.map((f: { username: string }) => f.username)).toEqual(['lena']);

      const again = await http().post('/api/friends/requests').set(as('nico')).send({ username: 'kai' }).expect(201);
      expect(again.body).toEqual({ relation: 'requested' });
    });

    it('rejects strangers and does not touch open requests', async () => {
      await http().post('/api/friends/requests').set(as('nico')).send({ username: 'kai' }).expect(201);
      const res = await http().delete('/api/friends/nico').set(as('kai')).expect(404);
      expect(res.body.code).toBe('NOT_FRIENDS');
      await http().delete('/api/friends/nobody').set(as('kai')).expect(404);

      const kaiView = await http().get('/api/friends').set(as('kai')).expect(200);
      expect(kaiView.body.incoming).toHaveLength(1);
    });

    it('requires sign-in', async () => {
      await http().delete('/api/friends/nico').expect(401);
    });
  });

  describe('details', () => {
    it('shows the habits and values of today, but no photo', async () => {
      await befriend('kai', 'nico');
      await prisma.dailyEntry.createMany({
        data: [
          { userId: ids['nico'], date: new Date('2026-12-21T00:00:00Z'), pagesRead: 10, weightKg: 70.5, photoKey: 'secret-photo.jpg' },
          // Yesterday is not shown
          { userId: ids['nico'], date: new Date('2026-12-20T00:00:00Z'), mobilityMinutes: 15 },
        ],
      });

      const res = await http().get('/api/friends/nico').set(as('kai')).expect(200);
      expect(res.body).toMatchObject({ username: 'nico', avatarUrl: null, date: '2026-12-21', completedCount: 3, done: false });
      expect(res.body.entry).toEqual({ pagesRead: 10, hasPhoto: true, weightKg: 70.5, sport: null, mobilityMinutes: null });
      expect(res.body.habits.map((h: { key: string; done: boolean }) => [h.key, h.done])).toEqual([
        ['reading', true],
        ['photo', true],
        ['weight', true],
        ['sport', false],
        ['mobility', false],
      ]);
      expect(JSON.stringify(res.body)).not.toContain('secret-photo');
    });

    it('is only for accepted friends, in both directions', async () => {
      await http().post('/api/friends/requests').set(as('kai')).send({ username: 'nico' }).expect(201);
      for (const [me, other] of [['kai', 'nico'], ['nico', 'kai'], ['kai', 'lena'], ['kai', 'nobody'], ['kai', 'kai']]) {
        const res = await http().get(`/api/friends/${other}`).set(as(me)).expect(404);
        expect(res.body.code).toBe('NOT_FRIENDS');
      }
      await http().get('/api/friends/nico').expect(401);

      await http().post('/api/friends/requests').set(as('nico')).send({ username: 'kai' }).expect(201);
      await http().get('/api/friends/nico').set(as('kai')).expect(200);
      await http().get('/api/friends/kai').set(as('nico')).expect(200);
      await http().delete('/api/friends/nico').set(as('kai')).expect(204);
      await http().get('/api/friends/kai').set(as('nico')).expect(404);
    });
  });

  describe('overview', () => {
    it('shows only how many tasks friends finished today', async () => {
      await befriend('kai', 'nico');
      await befriend('kai', 'lena');
      await prisma.dailyEntry.create({
        data: { userId: ids['nico'], date: new Date('2026-12-21T00:00:00Z'), pagesRead: 10, weightKg: 70, mobilityMinutes: 15 },
      });
      // Yesterday does not count
      await prisma.dailyEntry.create({
        data: { userId: ids['lena'], date: new Date('2026-12-20T00:00:00Z'), pagesRead: 10 },
      });

      const res = await http().get('/api/friends').set(as('kai')).expect(200);
      expect(res.body.friends).toEqual([
        { username: 'nico', avatarUrl: null, completedCount: 3, done: false },
        { username: 'lena', avatarUrl: null, completedCount: 0, done: false },
      ]);
      expect(JSON.stringify(res.body)).not.toMatch(/pagesRead|weight|70/);
    });

    it('does not show strangers', async () => {
      await http().post('/api/friends/requests').set(as('kai')).send({ username: 'nico' }).expect(201);
      const res = await http().get('/api/friends').set(as('kai')).expect(200);
      expect(res.body).toEqual({ friends: [], incoming: [] });
    });
  });
});
