import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { TokensService } from '../src/auth/tokens.service.js';
import { CLOCK } from '../src/common/clock.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';
import { migrateTestDatabase, testDatabaseUrl } from './support/test-db.js';

describe.skipIf(!testDatabaseUrl)('Entries (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let now = new Date('2026-12-21T12:00:00Z');
  let token: string;
  let userId: string;

  beforeAll(async () => {
    migrateTestDatabase(testDatabaseUrl!);
    process.env['DATABASE_URL'] = testDatabaseUrl;
    process.env['JWT_ACCESS_SECRET'] ??= 'e2e-secret';

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CLOCK)
      .useValue(() => now)
      .compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  }, 120_000);

  beforeEach(async () => {
    now = new Date('2026-12-21T12:00:00Z');
    await prisma.$executeRawUnsafe('TRUNCATE TABLE refresh_tokens, friendships, daily_entries, invite_codes, users CASCADE');
    // Registered on 18 Dec (Berlin), so 21 Dec is DAY 4
    userId = (
      await prisma.user.create({
        data: {
          username: 'kai_90',
          email: 'kai@example.com',
          passwordHash: 'x',
          createdAt: new Date('2026-12-18T09:00:00Z'),
        },
      })
    ).id;
    // Signed directly, so the login rate limit does not get in the way
    token = await app.get(TokensService).signAccessToken({ sub: userId, username: 'kai_90', role: 'USER' });
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('requires sign-in', async () => {
    await http().get('/api/entries/today').expect(401);
  });

  it('returns an empty day before anything is entered', async () => {
    const res = await http().get('/api/entries/today').set(auth()).expect(200);
    expect(res.body).toMatchObject({
      date: '2026-12-21',
      dayNumber: 4,
      isToday: true,
      completedCount: 0,
      done: false,
      previousWeightKg: null,
      entry: { pagesRead: null, hasPhoto: false, weightKg: null, sport: null, mobilityMinutes: null, photoUrl: null },
    });
    expect(res.body.habits.map((habit: { key: string }) => habit.key)).toEqual(['reading', 'photo', 'weight', 'sport', 'mobility']);
  });

  it('saves, corrects and clears tasks for today', async () => {
    await http().patch('/api/entries/2026-12-21').set(auth()).send({ pagesRead: 12, weightKg: 78.4 }).expect(200);
    const res = await http()
      .patch('/api/entries/2026-12-21')
      .set(auth())
      .send({ sport: { type: 'Laufen', minutes: 30 }, pagesRead: 15 })
      .expect(200);
    expect(res.body).toMatchObject({
      completedCount: 3,
      entry: { pagesRead: 15, weightKg: 78.4, sport: { type: 'Laufen', minutes: 30 } },
    });

    const cleared = await http().patch('/api/entries/2026-12-21').set(auth()).send({ weightKg: null }).expect(200);
    expect(cleared.body.completedCount).toBe(2);

    const today = await http().get('/api/entries/today').set(auth()).expect(200);
    expect(today.body.entry.pagesRead).toBe(15);
  });

  it('locks the day at midnight in Berlin', async () => {
    await http().patch('/api/entries/2026-12-21').set(auth()).send({ pagesRead: 12 }).expect(200);

    now = new Date('2026-12-21T23:00:01Z'); // 00:00:01 on 22 Dec in Berlin
    const locked = await http().patch('/api/entries/2026-12-21').set(auth()).send({ pagesRead: 20 }).expect(403);
    expect(locked.body.code).toBe('DAY_LOCKED');

    const today = await http().get('/api/entries/today').set(auth()).expect(200);
    expect(today.body).toMatchObject({ date: '2026-12-22', completedCount: 0 });
  });

  it('validates date and body', async () => {
    await http().patch('/api/entries/21.12.2026').set(auth()).send({ pagesRead: 1 }).expect(400);
    await http().patch('/api/entries/2026-12-21').set(auth()).send({ pagesRead: -1 }).expect(400);
    await http().patch('/api/entries/2026-12-21').set(auth()).send({ photoKey: 'x' }).expect(400);
  });

  describe('past days and history', () => {
    const entry = (date: string, data: Record<string, unknown>) =>
      prisma.dailyEntry.create({ data: { userId, date: new Date(`${date}T00:00:00Z`), ...data } });
    const all = { pagesRead: 10, photoKey: 'users/x/daily/a.jpg', weightKg: 80, sportType: 'Laufen', sportMinutes: 20, mobilityMinutes: 10 };

    it('shows a past day read-only with its DAY number', async () => {
      await entry('2026-12-19', { pagesRead: 12, weightKg: 78.4 });

      const res = await http().get('/api/entries/2026-12-19').set(auth()).expect(200);
      expect(res.body).toMatchObject({
        date: '2026-12-19',
        dayNumber: 2,
        isToday: false,
        completedCount: 2,
        done: false,
        entry: { pagesRead: 12, weightKg: 78.4 },
      });

      const empty = await http().get('/api/entries/2026-12-18').set(auth()).expect(200);
      expect(empty.body).toMatchObject({ dayNumber: 1, completedCount: 0 });

      const locked = await http().patch('/api/entries/2026-12-19').set(auth()).send({ pagesRead: 20 }).expect(403);
      expect(locked.body.code).toBe('DAY_LOCKED');
    });

    it('offers the last weight of an earlier day for today', async () => {
      await entry('2026-12-18', { weightKg: 79 });
      await entry('2026-12-19', { weightKg: 78.4 });
      await entry('2026-12-20', { pagesRead: 5 }); // no weight on this day
      const other = await prisma.user.create({ data: { username: 'nico', email: 'nico@example.com', passwordHash: 'x' } });
      await prisma.dailyEntry.create({ data: { userId: other.id, date: new Date('2026-12-20T00:00:00Z'), weightKg: 99 } });

      const today = await http().get('/api/entries/today').set(auth()).expect(200);
      expect(today.body).toMatchObject({ previousWeightKg: 78.4, entry: { weightKg: null } });

      const saved = await http().patch('/api/entries/2026-12-21').set(auth()).send({ weightKg: 78.3 }).expect(200);
      expect(saved.body).toMatchObject({ previousWeightKg: 78.4, entry: { weightKg: 78.3 } });

      const past = await http().get('/api/entries/2026-12-19').set(auth()).expect(200);
      expect(past.body.previousWeightKg).toBeNull();
    });

    it('rejects days before registration and in the future', async () => {
      const before = await http().get('/api/entries/2026-12-17').set(auth()).expect(404);
      expect(before.body.code).toBe('DAY_NOT_AVAILABLE');
      await http().get('/api/entries/2026-12-22').set(auth()).expect(404);
      await http().get('/api/entries/nope').set(auth()).expect(400);
    });

    it('returns the calendar data and counters', async () => {
      await entry('2026-12-18', all);
      await entry('2026-12-19', { pagesRead: 5 });
      // 20 Dec: nothing; 21 Dec (today): partial, not counted yet

      await http().patch('/api/entries/2026-12-21').set(auth()).send({ pagesRead: 3, weightKg: 79.25 }).expect(200);
      const res = await http().get('/api/entries/history').set(auth()).expect(200);
      expect(res.body).toEqual({
        firstDay: '2026-12-18',
        today: '2026-12-21',
        days: [
          { date: '2026-12-18', completedCount: 5 },
          { date: '2026-12-19', completedCount: 1 },
          { date: '2026-12-21', completedCount: 2 },
        ],
        weights: [
          { dayNumber: 1, weightKg: 80 },
          { dayNumber: 4, weightKg: 79.25 },
        ],
        photoCount: 1,
        categories: [
          { key: 'reading', name: 'Lesen', unit: 'Seiten', own: false, values: [{ dayNumber: 1, value: 10 }, { dayNumber: 2, value: 5 }, { dayNumber: 4, value: 3 }] },
          { key: 'sport', name: 'Sport', unit: 'Minuten', own: false, values: [{ dayNumber: 1, value: 20 }] },
          { key: 'mobility', name: 'Stretching / Mobility', unit: 'Minuten', own: false, values: [{ dayNumber: 1, value: 10 }] },
        ],
        summary: { total: 3, done: 1, partial: 1, missed: 1, score: 40 },
      });
    });

    it('resets the tracker: all entries gone, today is DAY 1', async () => {
      await entry('2026-12-19', all);
      await http().patch('/api/entries/2026-12-21').set(auth()).send({ pagesRead: 3 }).expect(200);
      const other = await prisma.user.create({ data: { username: 'nico', email: 'nico@example.com', passwordHash: 'x' } });
      await prisma.dailyEntry.create({ data: { userId: other.id, date: new Date('2026-12-19T00:00:00Z'), pagesRead: 1 } });

      await http().post('/api/entries/reset').expect(401);
      await http().post('/api/entries/reset').set(auth()).expect(204);

      const today = await http().get('/api/entries/today').set(auth()).expect(200);
      expect(today.body).toMatchObject({ date: '2026-12-21', dayNumber: 1, completedCount: 0, previousWeightKg: null });
      const history = await http().get('/api/entries/history').set(auth()).expect(200);
      expect(history.body).toMatchObject({ firstDay: '2026-12-21', days: [], weights: [], summary: { total: 0 } });
      const before = await http().get('/api/entries/2026-12-19').set(auth()).expect(404);
      expect(before.body.code).toBe('DAY_NOT_AVAILABLE');

      expect(await prisma.dailyEntry.count({ where: { userId } })).toBe(0);
      expect(await prisma.dailyEntry.count({ where: { userId: other.id } })).toBe(1);

      // The next day continues the new series
      now = new Date('2026-12-22T12:00:00Z');
      const next = await http().get('/api/entries/today').set(auth()).expect(200);
      expect(next.body.dayNumber).toBe(2);
    });

    it('keeps other users out', async () => {
      const other = await prisma.user.create({
        data: { username: 'nico', email: 'nico@example.com', passwordHash: 'x', createdAt: new Date('2026-12-01T09:00:00Z') },
      });
      await prisma.dailyEntry.create({ data: { userId: other.id, date: new Date('2026-12-19T00:00:00Z'), ...all } });

      const res = await http().get('/api/entries/2026-12-19').set(auth()).expect(200);
      expect(res.body.completedCount).toBe(0);
      const history = await http().get('/api/entries/history').set(auth()).expect(200);
      expect(history.body.days).toEqual([]);
      expect(history.body.weights).toEqual([]);
    });
  });
});
