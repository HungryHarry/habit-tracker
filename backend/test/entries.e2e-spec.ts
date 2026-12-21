import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { hashPassword } from '../src/auth/password.js';
import { CLOCK } from '../src/common/clock.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';
import { migrateTestDatabase, testDatabaseUrl } from './support/test-db.js';

describe.skipIf(!testDatabaseUrl)('Entries (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let now = new Date('2026-12-21T12:00:00Z');
  let token: string;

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
    await prisma.user.create({
      data: { username: 'kai_90', email: 'kai@example.com', passwordHash: await hashPassword('secret123') },
    });
    const res = await http().post('/api/auth/login').send({ email: 'kai@example.com', password: 'secret123' }).expect(200);
    token = res.body.accessToken;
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
    expect(res.body).toEqual({
      date: '2026-12-21',
      completedCount: 0,
      done: false,
      entry: { pagesRead: null, hasPhoto: false, weightKg: null, sport: null, mobilityMinutes: null, photoUrl: null },
    });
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
});
