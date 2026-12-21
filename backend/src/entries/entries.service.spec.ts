import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import { MemoryPhotoStorage } from '../storage/memory-photo-storage.js';
import { countCompleted, EntriesService, toEntryValues } from './entries.service.js';

function createService(now: string) {
  const upsert = vi.fn().mockResolvedValue({
    pagesRead: 12, photoKey: null, weightKg: null, sportType: null, sportMinutes: null, mobilityMinutes: null,
  });
  const user = { findUniqueOrThrow: vi.fn().mockResolvedValue({ createdAt: new Date('2026-12-20T10:00:00Z') }) };
  const prisma = { dailyEntry: { upsert }, user } as unknown as PrismaService;
  return { service: new EntriesService(prisma, () => new Date(now), new MemoryPhotoStorage()), upsert };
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

describe('countCompleted', () => {
  it('counts set fields, with the photo as a flag', () => {
    expect(countCompleted(toEntryValues(null))).toBe(0);
    expect(
      countCompleted({ pagesRead: 1, hasPhoto: true, weightKg: 70, sport: { type: 'Laufen', minutes: 5 }, mobilityMinutes: 5 }),
    ).toBe(5);
  });
});
