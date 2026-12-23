import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { hashPassword } from '../src/auth/password.js';
import { TokensService } from '../src/auth/tokens.service.js';
import { CLOCK } from '../src/common/clock.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { PUSH_SENDER, type PushMessage, type PushResult, type PushSender, type PushTarget } from '../src/push/push-sender.js';
import { setupApp } from '../src/setup-app.js';
import { migrateTestDatabase, testDatabaseUrl } from './support/test-db.js';

const SECRET = 'e2e-cron-secret';
const PASSWORD = 'secret123';
const OFF = { wakeup: false, wakeupHour: 7, evening: false, eveningHour: 20, friendRequests: false };

class FakePushSender implements PushSender {
  readonly publicKey = 'public-key';
  sent: { device: string; message: PushMessage; ttl: number }[] = [];
  result: PushResult = 'sent';

  send(target: PushTarget, message: PushMessage, ttl: number): Promise<PushResult> {
    this.sent.push({ device: target.endpoint.split('/').at(-1)!, message, ttl });
    return Promise.resolve(this.result);
  }
}

describe.skipIf(!testDatabaseUrl)('Push messages (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let now: Date;
  const sender = new FakePushSender();
  const users: Record<string, { id: string; token: string }> = {};

  beforeAll(async () => {
    migrateTestDatabase(testDatabaseUrl!);
    process.env['DATABASE_URL'] = testDatabaseUrl;
    process.env['JWT_ACCESS_SECRET'] ??= 'e2e-secret';
    process.env['CRON_SECRET'] = SECRET;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CLOCK)
      .useValue(() => now)
      .overrideProvider(PUSH_SENDER)
      .useValue(sender)
      .compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  }, 120_000);

  beforeEach(async () => {
    // 20:15 in Berlin (UTC+1)
    now = new Date('2026-12-21T19:15:00Z');
    sender.sent = [];
    sender.result = 'sent';
    await prisma.$executeRawUnsafe('TRUNCATE TABLE refresh_tokens, friendships, daily_entries, invite_codes, users CASCADE');
    const passwordHash = await hashPassword(PASSWORD);
    for (const username of ['kai', 'nico']) {
      const createdAt = new Date('2026-12-20T09:00:00Z');
      const { id } = await prisma.user.create({ data: { username, email: `${username}@example.com`, passwordHash, createdAt } });
      users[username] = { id, token: await app.get(TokensService).signAccessToken({ sub: id, username, role: 'USER' }) };
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = () => request(app.getHttpServer());
  const as = (name: string) => ({ Authorization: `Bearer ${users[name].token}` });
  const endpoint = (device: string) => `https://web.push.apple.com/${device}`;
  const text = (bytes: number) => Buffer.alloc(bytes, 4).toString('base64url');
  const save = (name: string, device: string, settings: object) =>
    http()
      .put('/api/push/device')
      .set(as(name))
      .send({ subscription: { endpoint: endpoint(device), keys: { p256dh: text(65), auth: text(16) } }, settings: { ...OFF, ...settings } });
  const read = async (name: string, device: string | null) =>
    (await http().post('/api/push/device').set(as(name)).send({ endpoint: device && endpoint(device) }).expect(200)).body;
  const run = async () => (await http().post('/api/push/reminders').set('Authorization', `Bearer ${SECRET}`).expect(200)).body;

  it('keeps the settings per device', async () => {
    await http().post('/api/push/device').send({ endpoint: null }).expect(401);
    expect(await read('kai', null)).toEqual({
      publicKey: 'public-key',
      hours: { wakeup: { min: 5, max: 11 }, evening: { min: 17, max: 23 } },
      settings: OFF,
    });
    await save('kai', 'phone', { evening: true, eveningHour: 21 }).expect(200);
    expect((await read('kai', 'phone')).settings).toEqual({ ...OFF, evening: true, eveningHour: 21 });
    expect((await read('kai', 'laptop')).settings).toEqual(OFF);
    // Another user cannot read the device, but takes it over by signing in on it
    expect((await read('nico', 'phone')).settings).toEqual(OFF);
    await save('nico', 'phone', {}).expect(200);
    expect(await prisma.pushSubscription.findMany({ select: { userId: true } })).toEqual([{ userId: users['nico'].id }]);
  });

  it('rejects unknown push services and wrong hours', async () => {
    const keys = { p256dh: text(65), auth: text(16) };
    await http().put('/api/push/device').set(as('kai')).send({ subscription: { endpoint: 'https://example.com/x', keys }, settings: OFF }).expect(400);
    await save('kai', 'phone', { eveningHour: 9 }).expect(400);
  });

  it('keeps at most 10 devices', async () => {
    for (let i = 0; i < 11; i++) await save('kai', `d${i}`, {}).expect(200);
    const rows = await prisma.pushSubscription.findMany({ select: { endpoint: true } });
    expect(rows).toHaveLength(10);
    expect(rows).not.toContainEqual({ endpoint: endpoint('d0') });
  });

  it('sends the evening reminder once, at the chosen hour, with the open habits', async () => {
    await http().post('/api/push/reminders').expect(401);
    await save('kai', 'phone', { evening: true }).expect(200);
    await save('kai', 'laptop', { evening: true, eveningHour: 21 }).expect(200);
    await save('nico', 'other', { wakeup: true }).expect(200);
    await prisma.dailyEntry.create({
      data: { userId: users['kai'].id, date: new Date('2026-12-21T00:00:00Z'), pagesRead: 5, weightKg: 80, mobilityMinutes: 10 },
    });

    expect(await Promise.all([run(), run()]).then((runs) => runs.reduce((sum, { sent }) => sum + sent, 0))).toBe(1);
    expect(sender.sent).toEqual([
      {
        device: 'phone',
        message: { title: 'Noch 2 Habits offen', body: 'Tagesfoto und Sport fehlen noch. Du hast bis 23:59 Zeit.', url: '/' },
        ttl: 3 * 3600 + 45 * 60,
      },
    ]);
    expect(await run()).toEqual({ sent: 0, failed: 0 });

    now = new Date('2026-12-21T20:00:00Z');
    expect(await run()).toEqual({ sent: 1, failed: 0 });
    now = new Date('2026-12-22T19:00:00Z');
    expect(await run()).toEqual({ sent: 1, failed: 0 });
    expect(sender.sent.map(({ device }) => device)).toEqual(['phone', 'laptop', 'phone']);
  });

  it('comes again on the same day after the time was changed', async () => {
    await save('kai', 'phone', { evening: true }).expect(200);
    expect((await run()).sent).toBe(1);
    await save('kai', 'phone', { evening: true, eveningHour: 21 }).expect(200);
    now = new Date('2026-12-21T20:00:00Z');
    expect((await run()).sent).toBe(1);
  });

  it('greets in the morning and leaves out people who are done', async () => {
    now = new Date('2026-12-21T06:00:00Z');
    await save('kai', 'phone', { wakeup: true }).expect(200);
    await save('nico', 'other', { wakeup: true }).expect(200);
    await prisma.dailyEntry.create({
      data: {
        userId: users['nico'].id,
        date: new Date('2026-12-21T00:00:00Z'),
        pagesRead: 5,
        photoKey: 'users/x/daily/a.jpg',
        weightKg: 80,
        sportType: 'Laufen',
        sportMinutes: 20,
        mobilityMinutes: 10,
      },
    });
    await run();
    expect(sender.sent.map(({ message }) => message)).toEqual([
      { title: 'Guten Morgen, kai!', body: 'DAY 2 startet. Deine 5 Habits warten auf dich.', url: '/' },
    ]);
  });

  it('forgets devices that are gone, but keeps them after other errors', async () => {
    await save('kai', 'phone', { evening: true }).expect(200);
    sender.result = 'failed';
    expect(await run()).toEqual({ sent: 0, failed: 1 });
    expect(await prisma.pushSubscription.count()).toBe(1);
    now = new Date('2026-12-22T19:00:00Z');
    sender.result = 'gone';
    await run();
    expect(await prisma.pushSubscription.count()).toBe(0);
  });

  it('tells about a new friend request, but not about an accepted one', async () => {
    await save('kai', 'phone', { friendRequests: true }).expect(200);
    await save('nico', 'other', { friendRequests: true }).expect(200);
    await http().post('/api/friends/requests').set(as('nico')).send({ username: 'kai' }).expect(201);
    await vi.waitFor(() => expect(sender.sent).toHaveLength(1));
    expect(sender.sent[0]).toMatchObject({ device: 'phone', message: { body: '@nico möchte dich als Freund hinzufügen.', url: '/friends' } });
    // Sent again while it is open, and accepted by asking back
    await http().post('/api/friends/requests').set(as('nico')).send({ username: 'kai' }).expect(201);
    await http().post('/api/friends/requests').set(as('kai')).send({ username: 'nico' }).expect(201);
    expect(sender.sent).toHaveLength(1);
  });

  it('removes the other devices when the password changes', async () => {
    for (const device of ['phone', 'lost']) await save('kai', device, {}).expect(200);
    await save('nico', 'other', {}).expect(200);
    await http()
      .put('/api/auth/password')
      .set(as('kai'))
      .send({ currentPassword: PASSWORD, newPassword: 'new-secret-1', pushEndpoint: endpoint('phone') })
      .expect(200);
    const rows = await prisma.pushSubscription.findMany({ select: { endpoint: true } });
    expect(rows.map((row) => row.endpoint).sort()).toEqual([endpoint('other'), endpoint('phone')]);
  });
});
