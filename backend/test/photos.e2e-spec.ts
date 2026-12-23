import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import sharp from 'sharp';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { hashPassword } from '../src/auth/password.js';
import { TokensService } from '../src/auth/tokens.service.js';
import { CLOCK } from '../src/common/clock.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';
import { MemoryPhotoStorage } from '../src/storage/memory-photo-storage.js';
import { PHOTO_STORAGE } from '../src/storage/photo-storage.js';
import { migrateTestDatabase, testDatabaseUrl } from './support/test-db.js';

const PASSWORD = 'secret123';

describe.skipIf(!testDatabaseUrl)('Photos (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let storage: MemoryPhotoStorage;
  let now = new Date('2026-12-21T12:00:00Z');
  let kaiId: string;
  let kaiToken: string;
  let nicoToken: string;
  let jpeg: Buffer;

  beforeAll(async () => {
    migrateTestDatabase(testDatabaseUrl!);
    process.env['DATABASE_URL'] = testDatabaseUrl;
    process.env['JWT_ACCESS_SECRET'] ??= 'e2e-secret';
    storage = new MemoryPhotoStorage();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CLOCK)
      .useValue(() => now)
      .overrideProvider(PHOTO_STORAGE)
      .useValue(storage)
      .compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    jpeg = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: '#9400d3' } }).jpeg().toBuffer();
  }, 120_000);

  beforeEach(async () => {
    now = new Date('2026-12-21T12:00:00Z');
    storage.objects.clear();
    await prisma.$executeRawUnsafe('TRUNCATE TABLE refresh_tokens, friendships, daily_entries, invite_codes, users CASCADE');
    const passwordHash = await hashPassword(PASSWORD);
    const kai = await prisma.user.create({ data: { username: 'kai', email: 'kai@example.com', passwordHash } });
    const nico = await prisma.user.create({ data: { username: 'nico', email: 'nico@example.com', passwordHash } });
    kaiId = kai.id;
    await prisma.friendship.create({ data: { requesterId: kai.id, addresseeId: nico.id, status: 'ACCEPTED' } });
    const tokens = app.get(TokensService);
    kaiToken = await tokens.signAccessToken({ sub: kai.id, username: 'kai', role: 'USER' });
    nicoToken = await tokens.signAccessToken({ sub: nico.id, username: 'nico', role: 'USER' });
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = () => request(app.getHttpServer());
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });
  const uploadDaily = (date = '2026-12-21', body: Buffer = jpeg) =>
    http().put(`/api/entries/${date}/photo`).set(as(kaiToken)).attach('photo', body, 'photo.jpg');

  describe('daily photo', () => {
    it('stores a shrunken JPEG and counts the task as done', async () => {
      const res = await uploadDaily().expect(200);

      expect(res.body.completedCount).toBe(1);
      expect(res.body.entry.photoUrl).toMatch(/^https:\/\/storage\.test\/users\//);
      const [[key, object]] = [...storage.objects];
      expect(key).toMatch(new RegExp(`^users/${kaiId}/daily/2026-12-21-`));
      expect(object.contentType).toBe('image/jpeg');
      // Shrunk to 1600 x 1200, plus the 12 px accent frame with the DAY label (wireframe 9b)
      expect(await sharp(object.body).metadata()).toMatchObject({ width: 1624, height: 1224 });

      const today = await http().get('/api/entries/today').set(as(kaiToken)).expect(200);
      expect(today.body.entry.photoUrl).toEqual(expect.any(String));
    });

    it('replaces the old file on a new upload', async () => {
      await uploadDaily().expect(200);
      const [firstKey] = storage.objects.keys();
      await uploadDaily().expect(200);
      expect(storage.objects.size).toBe(1);
      expect(storage.objects.has(firstKey!)).toBe(false);
    });

    it('removes the photo', async () => {
      await uploadDaily().expect(200);
      const res = await http().delete('/api/entries/2026-12-21/photo').set(as(kaiToken)).expect(200);
      expect(res.body.entry.photoUrl).toBeNull();
      expect(res.body.completedCount).toBe(0);
      expect(storage.objects.size).toBe(0);
    });

    it('locks past days', async () => {
      const res = await uploadDaily('2026-12-20').expect(403);
      expect(res.body.code).toBe('DAY_LOCKED');
      expect(storage.objects.size).toBe(0);
    });

    it('rejects files that are not images', async () => {
      const res = await uploadDaily('2026-12-21', Buffer.from('hello')).expect(400);
      expect(res.body.code).toBe('UNSUPPORTED_IMAGE');
    });

    it('rejects a request without a file', async () => {
      const res = await http().put('/api/entries/2026-12-21/photo').set(as(kaiToken)).expect(400);
      expect(res.body.code).toBe('MISSING_FILE');
    });

    it('lists all own photos since DAY 1 for the slideshow, oldest first', async () => {
      await prisma.user.update({ where: { id: kaiId }, data: { createdAt: new Date('2026-12-20T10:00:00Z') } });
      await uploadDaily().expect(200);
      now = new Date('2026-12-23T12:00:00Z');
      await uploadDaily('2026-12-23').expect(200);

      const res = await http().get('/api/entries/photos').set(as(kaiToken)).expect(200);
      expect(res.body.photos).toEqual([
        { dayNumber: 2, url: expect.stringContaining(`users/${kaiId}/daily/2026-12-21-`) },
        { dayNumber: 4, url: expect.stringContaining(`users/${kaiId}/daily/2026-12-23-`) },
      ]);
      expect((await http().get('/api/entries/history').set(as(kaiToken)).expect(200)).body.photoCount).toBe(2);

      expect((await http().get('/api/entries/photos').set(as(nicoToken)).expect(200)).body).toEqual({ photos: [] });
      await http().get('/api/entries/photos').expect(401);
    });

    it('never shows the daily photo to friends', async () => {
      await uploadDaily().expect(200);
      const res = await http().get('/api/friends').set(as(nicoToken)).expect(200);
      expect(res.body.friends).toEqual([{ username: 'kai', avatarUrl: null, completedCount: 1, done: false }]);
      expect(JSON.stringify(res.body)).not.toContain('daily');
    });
  });

  describe('avatar', () => {
    it('stores a square picture that friends and search can see', async () => {
      const res = await http().put('/api/account/avatar').set(as(kaiToken)).attach('photo', jpeg, 'me.jpg').expect(200);
      expect(res.body.avatarUrl).toMatch(/avatar/);
      const [object] = storage.objects.values();
      expect(await sharp(object!.body).metadata()).toMatchObject({ width: 400, height: 400 });

      const me = await http().get('/api/auth/me').set(as(kaiToken)).expect(200);
      expect(me.body.avatarUrl).toMatch(/avatar/);
      const friends = await http().get('/api/friends').set(as(nicoToken)).expect(200);
      expect(friends.body.friends[0].avatarUrl).toMatch(/avatar/);
      const search = await http().get('/api/users/search?q=kai').set(as(nicoToken)).expect(200);
      expect(search.body.exact.avatarUrl).toMatch(/avatar/);
    });

    it('removes the picture', async () => {
      await http().put('/api/account/avatar').set(as(kaiToken)).attach('photo', jpeg, 'me.jpg').expect(200);
      const res = await http().delete('/api/account/avatar').set(as(kaiToken)).expect(200);
      expect(res.body.avatarUrl).toBeNull();
      expect(storage.objects.size).toBe(0);
    });

    it('requires sign-in', async () => {
      await http().put('/api/account/avatar').attach('photo', jpeg, 'me.jpg').expect(401);
    });
  });

  it('deletes all photos with the account', async () => {
    await uploadDaily().expect(200);
    await http().put('/api/account/avatar').set(as(kaiToken)).attach('photo', jpeg, 'me.jpg').expect(200);
    await prisma.user.findUniqueOrThrow({ where: { id: kaiId } });
    storage.objects.set('users/someone-else/avatar/x.jpg', { body: Buffer.from('x'), contentType: 'image/jpeg' });

    await http().delete('/api/auth/account').set(as(kaiToken)).send({ password: PASSWORD }).expect(204);

    expect([...storage.objects.keys()]).toEqual(['users/someone-else/avatar/x.jpg']);
  });
});
