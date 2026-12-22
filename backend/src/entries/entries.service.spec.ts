import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import { MemoryPhotoStorage } from '../storage/memory-photo-storage.js';
import { countCompleted, EntriesService, toEntryValues } from './entries.service.js';

function createService(now: string) {
  const upsert = vi.fn().mockResolvedValue({
    pagesRead: 12, photoKey: null, weightKg: null, sportType: null, sportMinutes: null, mobilityMinutes: null,
  });
  const user = { findUniqueOrThrow: vi.fn().mockResolvedValue({ createdAt: new Date('2026-12-20T10:00:00Z') }) };
  const findFirst = vi.fn().mockResolvedValue(null);
  const prisma = { dailyEntry: { upsert, findFirst }, user } as unknown as PrismaService;
  return { service: new EntriesService(prisma, () => new Date(now), new MemoryPhotoStorage()), upsert, findFirst };
}

describe('EntriesService.update', () => {
  it('saves today and returns the progress', async () => {
    const { service, upsert } = createService('2026-12-21T12:00:00Z');
    const day = await service.update('u1', '2026-12-21', { pagesRead: 12 });

    expect(day).toMatchObject({ date: '2026-12-21', dayNumber: 2, isToday: true, completedCount: 1, done: false });
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: { pagesRead: 12 }, create: expect.objectContaining({ userId: 'u1', pagesRead: 12 }) }),
    );
  });

  it('locks yesterday right after midnight in Berlin', async () => {
    // 23:05 UTC on 21 Dec = 00:05 on 22 Dec in Berlin
    const { service, upsert } = createService('2026-12-21T23:05:00Z');
    await expect(service.update('u1', '2026-12-21', { pagesRead: 12 })).rejects.toBeInstanceOf(ForbiddenException);
    expect(upsert).not.toHaveBeenCalled();
  });

  it('rejects future days', async () => {
    const { service } = createService('2026-12-21T12:00:00Z');
    await expect(service.update('u1', '2026-12-22', { pagesRead: 12 })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('maps sport to both columns and clears them with null', async () => {
    const { service, upsert } = createService('2026-12-21T12:00:00Z');
    await service.update('u1', '2026-12-21', { sport: { type: 'Laufen', minutes: 30 } });
    expect(upsert.mock.calls[0][0].update).toEqual({ sportType: 'Laufen', sportMinutes: 30 });

    await service.update('u1', '2026-12-21', { sport: null });
    expect(upsert.mock.calls[1][0].update).toEqual({ sportType: null, sportMinutes: null });
  });
});

describe('previous weight', () => {
  it('is the last one tracked before today, as a number', async () => {
    const { service, findFirst } = createService('2026-12-21T12:00:00Z');
    findFirst.mockResolvedValue({ weightKg: '78.40' }); // Prisma decimals are not numbers
    const day = await service.update('u1', '2026-12-21', { pagesRead: 12 });

    expect(day.previousWeightKg).toBe(78.4);
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1', date: { lt: new Date('2026-12-21T00:00:00Z') }, weightKg: { not: null } },
        orderBy: { date: 'desc' },
      }),
    );
  });

  it('is null before the first weight', async () => {
    const { service } = createService('2026-12-21T12:00:00Z');
    expect((await service.update('u1', '2026-12-21', { pagesRead: 12 })).previousWeightKg).toBeNull();
  });
});

describe('EntriesService.reset', () => {
  it('deletes entries and daily photos, keeps the avatar and starts DAY 1 today', async () => {
    const now = new Date('2026-12-21T12:00:00Z');
    const deleteMany = vi.fn().mockReturnValue('deleteMany');
    const update = vi.fn().mockReturnValue('update');
    const $transaction = vi.fn().mockResolvedValue([]);
    const prisma = { dailyEntry: { deleteMany }, user: { update }, $transaction } as unknown as PrismaService;
    const storage = new MemoryPhotoStorage();
    await storage.put('users/u1/daily/2026-12-20-a.jpg', Buffer.from('x'), 'image/jpeg');
    await storage.put('users/u1/avatar/b.jpg', Buffer.from('x'), 'image/jpeg');
    await storage.put('users/u2/daily/2026-12-20-c.jpg', Buffer.from('x'), 'image/jpeg');

    await new EntriesService(prisma, () => now, storage).reset('u1');

    expect(deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
    expect(update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { trackerResetAt: now } });
    expect($transaction).toHaveBeenCalledWith(['deleteMany', 'update']);
    expect([...storage.objects.keys()]).toEqual(['users/u1/avatar/b.jpg', 'users/u2/daily/2026-12-20-c.jpg']);
  });

  describe('history', () => {
    const row = (date: string, values: Record<string, unknown>) => ({
      date: new Date(`${date}T00:00:00Z`),
      pagesRead: null, photoKey: null, weightKg: null, sportType: null, sportMinutes: null, mobilityMinutes: null,
      ...values,
    });

    function historyOf(rows: unknown[]) {
      const user = {
        findUniqueOrThrow: vi.fn().mockResolvedValue({ createdAt: new Date('2026-12-18T10:00:00Z'), trackerResetAt: null }),
      };
      const prisma = { user, dailyEntry: { findMany: vi.fn().mockResolvedValue(rows) } } as unknown as PrismaService;
      return new EntriesService(prisma, () => new Date('2026-12-21T12:00:00Z'), new MemoryPhotoStorage()).history('u1');
    }

    it('returns the weights as numbers with their DAY number, without days that have none', async () => {
      const history = await historyOf([
        row('2026-12-18', { weightKg: '84.60' }), // Prisma decimals are not numbers
        row('2026-12-19', { pagesRead: 10 }),
        row('2026-12-21', { weightKg: '84.25' }),
      ]);
      expect(history.weights).toEqual([
        { dayNumber: 1, weightKg: 84.6 },
        { dayNumber: 4, weightKg: 84.25 },
      ]);
      expect(history.days).toHaveLength(3);
    });

    it('leaves out weights from before DAY 1', async () => {
      const history = await historyOf([row('2026-12-17', { weightKg: '90' }), row('2026-12-20', { weightKg: '84' })]);
      expect(history.weights).toEqual([{ dayNumber: 3, weightKg: 84 }]);
    });

    it('has no weights without a weight entry', async () => {
      expect((await historyOf([row('2026-12-19', { pagesRead: 10 })])).weights).toEqual([]);
    });
  });

  it('counts days from the reset instead of the registration', async () => {
    const user = {
      findUniqueOrThrow: vi.fn().mockResolvedValue({
        createdAt: new Date('2026-12-01T10:00:00Z'),
        trackerResetAt: new Date('2026-12-20T23:30:00Z'), // 00:30 on 21 Dec in Berlin
      }),
    };
    const findUnique = vi.fn().mockResolvedValue(null);
    const findFirst = vi.fn().mockResolvedValue(null);
    const prisma = { user, dailyEntry: { findUnique, findFirst } } as unknown as PrismaService;
    const service = new EntriesService(prisma, () => new Date('2026-12-22T12:00:00Z'), new MemoryPhotoStorage());

    await expect(service.getDay('u1', '2026-12-22')).resolves.toMatchObject({ dayNumber: 2 });
    await expect(service.getDay('u1', '2026-12-20')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('countCompleted', () => {
  it('counts set fields, with the photo as a flag', () => {
    expect(countCompleted(toEntryValues(null))).toBe(0);
    expect(
      countCompleted({ pagesRead: 1, hasPhoto: true, weightKg: 70, sport: { type: 'Laufen', minutes: 5 }, mobilityMinutes: 5 }),
    ).toBe(5);
  });
});
