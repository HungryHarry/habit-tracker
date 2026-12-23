import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { HabitsService } from '../habits/habits.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { MemoryPhotoStorage } from '../storage/memory-photo-storage.js';
import { EntriesService } from './entries.service.js';

const RUN_ID = '3f0a3c1e-6c1b-4a8e-9a53-0d4f3f2a7b11';
const noValues = {
  pagesRead: null, photoKey: null, weightKg: null, sportType: null, sportMinutes: null, mobilityMinutes: null,
  clearedHabits: [], habitValues: [],
};

function entriesService(prisma: PrismaService, now: Date, storage = new MemoryPhotoStorage()) {
  const clock = () => now;
  return new EntriesService(prisma, clock, storage, new HabitsService(prisma, clock));
}

function createService(now: string, selections: unknown[] = []) {
  const upsert = vi.fn().mockResolvedValue({ id: 'e1' });
  const findUniqueOrThrow = vi.fn().mockResolvedValue({ ...noValues, pagesRead: 12 });
  const user = { findUniqueOrThrow: vi.fn().mockResolvedValue({ createdAt: new Date('2026-12-20T10:00:00Z') }) };
  const findFirst = vi.fn().mockResolvedValue(null);
  const habitValue = { upsert: vi.fn(), deleteMany: vi.fn() };
  const mock = {
    dailyEntry: { upsert, findFirst, findUniqueOrThrow },
    user,
    habitSelection: { findMany: vi.fn().mockResolvedValue(selections) },
    habit: { findMany: vi.fn().mockResolvedValue([{ id: RUN_ID, name: 'Laufen', unit: 'km' }]) },
    habitValue,
    $queryRaw: vi.fn(),
    $transaction: vi.fn((run: (tx: unknown) => unknown) => run(mock)),
  };
  const prisma = mock as unknown as PrismaService;
  return { service: entriesService(prisma, new Date(now)), upsert, findFirst, findUniqueOrThrow, habitValue };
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

describe('own habits', () => {
  const selections = [{ fromDate: new Date('2026-12-21T00:00:00Z'), habits: ['reading', 'photo', 'weight', 'sport', RUN_ID] }];

  it('saves the value and returns it with the habit', async () => {
    const { service, habitValue, findUniqueOrThrow } = createService('2026-12-21T12:00:00Z', selections);
    findUniqueOrThrow.mockResolvedValue({ ...noValues, habitValues: [{ entryId: 'e1', habitId: RUN_ID, value: '5.50' }] });
    const day = await service.update('u1', '2026-12-21', { habitValues: { [RUN_ID]: 5.5 } });

    expect(habitValue.upsert).toHaveBeenCalledWith(expect.objectContaining({ update: { value: 5.5 } }));
    expect(day.completedCount).toBe(1);
    expect(day.habits.map((habit) => habit.name)).toEqual(['Lesen', 'Tagesfoto', 'Gewicht', 'Sport', 'Laufen']);
    expect(day.habits[4]).toEqual({
      key: RUN_ID, name: 'Laufen', unit: 'km', own: true, done: true, value: 5.5, rule: { wholeNumber: false, max: 1_000_000 },
    });
  });

  it('removes the value with null', async () => {
    const { service, habitValue } = createService('2026-12-21T12:00:00Z', selections);
    await service.update('u1', '2026-12-21', { habitValues: { [RUN_ID]: null } });
    expect(habitValue.deleteMany).toHaveBeenCalledWith({ where: { entryId: 'e1', habitId: RUN_ID } });
  });

  it('rejects impossible values and habits that are not selected', async () => {
    const { service, upsert } = createService('2026-12-21T12:00:00Z', selections);
    await expect(service.update('u1', '2026-12-21', { habitValues: { [RUN_ID]: 0 } })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.update('u1', '2026-12-21', { mobilityMinutes: 10 })).rejects.toBeInstanceOf(ConflictException);
    expect(upsert).not.toHaveBeenCalled();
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
    const deleteMany = vi.fn();
    const update = vi.fn();
    const habits = ['reading', 'photo', 'weight', 'sport', RUN_ID];
    const habitSelection = {
      findMany: vi.fn().mockResolvedValue([{ fromDate: new Date('2026-12-19T00:00:00Z'), habits }]),
      deleteMany: vi.fn(),
      create: vi.fn(),
    };
    const habit = { deleteMany: vi.fn() };
    const mock = {
      dailyEntry: { deleteMany }, user: { update }, habitSelection, habit, $queryRaw: vi.fn(),
      $transaction: vi.fn((run: (tx: unknown) => unknown) => run(mock)),
    };
    const prisma = mock as unknown as PrismaService;
    const storage = new MemoryPhotoStorage();
    await storage.put('users/u1/daily/2026-12-20-a.jpg', Buffer.from('x'), 'image/jpeg');
    await storage.put('users/u1/avatar/b.jpg', Buffer.from('x'), 'image/jpeg');
    await storage.put('users/u2/daily/2026-12-20-c.jpg', Buffer.from('x'), 'image/jpeg');

    await entriesService(prisma, now, storage).reset('u1');

    expect(deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
    expect(update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { trackerResetAt: now } });
    // The current 5 habits stay
    expect(habitSelection.create).toHaveBeenCalledWith({ data: { userId: 'u1', fromDate: new Date('2026-12-21T00:00:00Z'), habits } });
    expect([...storage.objects.keys()]).toEqual(['users/u1/avatar/b.jpg', 'users/u2/daily/2026-12-20-c.jpg']);
  });

  describe('history', () => {
    const row = (date: string, values: Record<string, unknown>) => ({
      date: new Date(`${date}T00:00:00Z`),
      ...noValues,
      ...values,
    });

    function historyOf(rows: unknown[], selections: unknown[] = [], habits: unknown[] = []) {
      const user = {
        findUniqueOrThrow: vi.fn().mockResolvedValue({ createdAt: new Date('2026-12-18T10:00:00Z'), trackerResetAt: null }),
      };
      const prisma = {
        user,
        dailyEntry: { findMany: vi.fn().mockResolvedValue(rows) },
        habitSelection: { findMany: vi.fn().mockResolvedValue(selections) },
        habit: { findMany: vi.fn().mockResolvedValue(habits) },
      } as unknown as PrismaService;
      return entriesService(prisma, new Date('2026-12-21T12:00:00Z')).history('u1');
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

    it('keeps a day done after the values of a deselected habit were deleted', async () => {
      const done = { pagesRead: 1, photoKey: 'p', weightKg: '80', sportType: 'Laufen', sportMinutes: 5 };
      const history = await historyOf(
        [row('2026-12-19', { ...done, clearedHabits: ['mobility'] }), row('2026-12-21', done)],
        [{ fromDate: new Date('2026-12-21T00:00:00Z'), habits: ['reading', 'photo', 'weight', 'sport', RUN_ID] }],
      );
      expect(history.days).toEqual([
        { date: '2026-12-19', completedCount: 5 },
        { date: '2026-12-21', completedCount: 4 },
      ]);
    });

    it('counts the daily photos since DAY 1', async () => {
      const history = await historyOf([
        row('2026-12-17', { photoKey: 'too-early' }),
        row('2026-12-19', { photoKey: 'a' }),
        row('2026-12-20', { pagesRead: 5 }),
        row('2026-12-21', { photoKey: 'b' }),
      ]);
      expect(history.photoCount).toBe(2);
    });

    it('returns the values per habit, without weight, photo and habits that have none', async () => {
      const history = await historyOf([
        row('2026-12-17', { pagesRead: 99 }), // before DAY 1
        row('2026-12-18', { pagesRead: 10, weightKg: '80', photoKey: 'a' }),
        row('2026-12-20', { sportType: 'Laufen', sportMinutes: 30 }),
        row('2026-12-21', { pagesRead: 5 }),
      ]);
      expect(history.categories).toEqual([
        { key: 'reading', name: 'Lesen', unit: 'Seiten', own: false, values: [{ dayNumber: 1, value: 10 }, { dayNumber: 4, value: 5 }] },
        { key: 'sport', name: 'Sport', unit: 'Minuten', own: false, values: [{ dayNumber: 3, value: 30 }] },
      ]);
    });

    it('returns the values of own habits as numbers', async () => {
      const history = await historyOf(
        [row('2026-12-21', { habitValues: [{ habitId: RUN_ID, value: '5.25' }] })],
        [{ fromDate: new Date('2026-12-21T00:00:00Z'), habits: ['reading', 'photo', 'weight', 'sport', RUN_ID] }],
        [{ id: RUN_ID, name: 'Laufen', unit: 'km' }],
      );
      expect(history.categories).toEqual([{ key: RUN_ID, name: 'Laufen', unit: 'km', own: true, values: [{ dayNumber: 4, value: 5.25 }] }]);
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
    const habitSelection = { findMany: vi.fn().mockResolvedValue([]) };
    const prisma = { user, dailyEntry: { findUnique, findFirst }, habitSelection } as unknown as PrismaService;
    const service = entriesService(prisma, new Date('2026-12-22T12:00:00Z'));

    await expect(service.getDay('u1', '2026-12-22')).resolves.toMatchObject({ dayNumber: 2 });
    await expect(service.getDay('u1', '2026-12-20')).rejects.toBeInstanceOf(NotFoundException);
  });
});
