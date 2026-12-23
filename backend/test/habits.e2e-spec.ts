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

type HabitItem = { key: string; name: string; own: boolean; selected: boolean };

const BUILT_IN = ['reading', 'photo', 'weight', 'sport', 'mobility'];

describe.skipIf(!testDatabaseUrl)('Five Habits (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let now: Date;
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
    ({ id: userId, token } = await signUp('kai_90'));
  });

  afterAll(async () => {
    await app?.close();
  });

  async function signUp(username: string) {
    const createdAt = new Date('2026-12-18T09:00:00Z');
    const { id } = await prisma.user.create({ data: { username, email: `${username}@example.com`, passwordHash: 'x', createdAt } });
    return { id, token: await app.get(TokensService).signAccessToken({ sub: id, username, role: 'USER' }) };
  }

  const http = () => request(app.getHttpServer());
  const auth = (value = token) => ({ Authorization: `Bearer ${value}` });

  async function create(name: string, unit = 'km'): Promise<string> {
    const res = await http().post('/api/habits').set(auth()).send({ name, unit }).expect(201);
    return res.body.habits.find((habit: HabitItem) => habit.name === name).key;
  }
  const select = (habits: string[]) => http().put('/api/habits/selection').set(auth()).send({ habits });
  const patch = (body: object) => http().patch('/api/entries/2026-12-21').set(auth()).send(body);
  const get = async (path: string) => (await http().get(path).set(auth()).expect(200)).body;

  it('starts with the 5 built-in habits', async () => {
    await http().get('/api/habits').expect(401);
    const body = await get('/api/habits');
    expect(body.maxOwn).toBe(5);
    expect(body.habits.map((habit: HabitItem) => [habit.key, habit.selected])).toEqual(BUILT_IN.map((key) => [key, true]));
  });

  it('creates at most 5 own habits with different names', async () => {
    for (const name of ['Laufen', 'B', 'C', 'D']) await create(name);
    expect((await http().post('/api/habits').set(auth()).send({ name: 'laufen', unit: 'km' }).expect(409)).body.code).toBe('HABIT_EXISTS');
    expect((await http().post('/api/habits').set(auth()).send({ name: 'Lesen', unit: 'km' }).expect(409)).body.code).toBe('HABIT_EXISTS');
    await create('E');
    expect((await http().post('/api/habits').set(auth()).send({ name: 'F', unit: 'km' }).expect(409)).body.code).toBe('HABIT_LIMIT');
  });

  it('changes the habits from today on and keeps the calendar', async () => {
    const day = (date: string, data: object) => prisma.dailyEntry.create({ data: { userId, date: new Date(`${date}T00:00:00Z`), ...data } });
    const all = { pagesRead: 10, photoKey: 'users/x/daily/a.jpg', weightKg: 80, sportType: 'Laufen', sportMinutes: 20, mobilityMinutes: 10 };
    await day('2026-12-19', all);
    await day('2026-12-21', all);
    const run = await create('Laufen');

    await select(BUILT_IN.slice(0, 4)).expect(400);
    const walk = await create('Spazieren', 'Minuten');
    await select(['reading', 'sport', 'mobility', run, walk]).expect(200);

    const past = await get('/api/entries/2026-12-19');
    expect(past).toMatchObject({ completedCount: 5, done: true, entry: { weightKg: null, hasPhoto: true, pagesRead: 10 } });
    expect(past.habits.find((habit: HabitItem) => habit.key === 'weight')).toMatchObject({ done: true });

    const today = await get('/api/entries/today');
    expect(today).toMatchObject({ completedCount: 3, done: false, previousWeightKg: null });
    expect(today.habits.map((habit: HabitItem) => habit.name)).toEqual(['Lesen', 'Sport', 'Stretching / Mobility', 'Laufen', 'Spazieren']);

    expect((await patch({ weightKg: 80 }).expect(409)).body.code).toBe('HABIT_NOT_SELECTED');
    expect((await patch({ habitValues: { [walk]: 1.5 } }).expect(400)).body.code).toBe('INVALID_VALUE');
    const saved = await patch({ habitValues: { [run]: 5.25, [walk]: 30 } }).expect(200);
    expect(saved.body).toMatchObject({ completedCount: 5, done: true });

    const history = await get('/api/entries/history');
    expect(history).toMatchObject({ weights: [], summary: { total: 4, done: 2, missed: 2 } });
    expect(history.categories).toContainEqual(expect.objectContaining({ key: run, own: true, values: [{ dayNumber: 4, value: 5.25 }] }));
  });

  it('keeps the name and the done state of a deleted own habit in past days', async () => {
    const run = await create('Laufen');
    await select(['reading', 'photo', 'weight', 'sport', run]).expect(200);
    await patch({ habitValues: { [run]: 5 } }).expect(200);
    expect((await http().delete(`/api/habits/${run}`).set(auth()).expect(409)).body.code).toBe('HABIT_IN_USE');

    now = new Date('2026-12-22T12:00:00Z');
    await select(BUILT_IN).expect(200);
    const list = await http().delete(`/api/habits/${run}`).set(auth()).expect(200);
    expect(list.body.habits).toHaveLength(5);

    const past = await get('/api/entries/2026-12-21');
    expect(past.completedCount).toBe(1);
    expect(past.habits[4]).toMatchObject({ name: 'Laufen', done: true, value: null });
    expect(await prisma.habitValue.count()).toBe(0);
  });

  it('keeps the current habits when the tracker is reset', async () => {
    const run = await create('Laufen');
    await select(['reading', 'photo', 'weight', 'sport', run]).expect(200);
    now = new Date('2026-12-23T12:00:00Z');
    await http().post('/api/entries/reset').set(auth()).expect(204);
    const today = await get('/api/entries/today');
    expect(today).toMatchObject({ dayNumber: 1, completedCount: 0 });
    expect(today.habits[4].name).toBe('Laufen');
  });

  it('keeps the habits of other users apart', async () => {
    const run = await create('Laufen');
    const other = await signUp('nico');
    await http().delete(`/api/habits/${run}`).set(auth(other.token)).expect(404);
    const res = await http()
      .put('/api/habits/selection')
      .set(auth(other.token))
      .send({ habits: ['reading', 'photo', 'weight', 'sport', run] })
      .expect(400);
    expect(res.body.code).toBe('UNKNOWN_HABIT');
  });
});
