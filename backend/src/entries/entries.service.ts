import { ForbiddenException, Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { CLOCK, type Clock } from '../common/clock.js';
import type { DailyEntry } from '../generated/prisma/client.js';
import { processDailyPhoto } from '../photos/image.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { dailyPhotoKey, dailyPhotoPrefix, signedUrlOrNull } from '../storage/photo-keys.js';
import { PHOTO_STORAGE, type PhotoStorage } from '../storage/photo-storage.js';
import { berlinDay, daysBetween, dayToDate } from './berlin-day.js';
import type { UpdateEntryInput } from './entries.schemas.js';
import { dayNumber, summarize, TASK_COUNT, type HistorySummary } from './history.js';

export { TASK_COUNT };

export type EntryValues = {
  pagesRead: number | null;
  hasPhoto: boolean;
  weightKg: number | null;
  sport: { type: string; minutes: number } | null;
  mobilityMinutes: number | null;
};

export type DayView = {
  date: string;
  /** DAY 1 = day of registration or of the last tracker reset */
  dayNumber: number;
  isToday: boolean;
  completedCount: number;
  done: boolean;
  /** Last weight tracked before today, to start from when entering a new one; always null for past days */
  previousWeightKg: number | null;
  entry: EntryValues & {
    /** Short-lived signed link to the daily photo; only ever sent to its owner. */
    photoUrl: string | null;
  };
};

export type HistoryView = {
  /** First tracked day (DAY 1) and today, both `YYYY-MM-DD` in Europe/Berlin */
  firstDay: string;
  today: string;
  /** Days with at least one task done; all other days in the range have 0 */
  days: { date: string; completedCount: number }[];
  /** Days with a weight entry since DAY 1, oldest first */
  weights: { dayNumber: number; weightKg: number }[];
  summary: HistorySummary;
};

const EMPTY: EntryValues = { pagesRead: null, hasPhoto: false, weightKg: null, sport: null, mobilityMinutes: null };

export function toEntryValues(entry: DailyEntry | null): EntryValues {
  if (!entry) return EMPTY;
  return {
    pagesRead: entry.pagesRead,
    hasPhoto: entry.photoKey !== null,
    weightKg: entry.weightKg === null ? null : Number(entry.weightKg),
    sport:
      entry.sportType !== null && entry.sportMinutes !== null
        ? { type: entry.sportType, minutes: entry.sportMinutes }
        : null,
    mobilityMinutes: entry.mobilityMinutes,
  };
}

/** A task counts as done when its field is set (see ADR-2). */
export function countCompleted(values: EntryValues): number {
  return [
    values.pagesRead !== null,
    values.hasPhoto,
    values.weightKg !== null,
    values.sport !== null,
    values.mobilityMinutes !== null,
  ].filter(Boolean).length;
}

@Injectable()
export class EntriesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PHOTO_STORAGE) private readonly storage: PhotoStorage,
  ) {}

  private async toDayView(userId: string, date: string, entry: DailyEntry | null): Promise<DayView> {
    const values = toEntryValues(entry);
    const completedCount = countCompleted(values);
    const isToday = date === this.today();
    const [firstDay, photoUrl, previousWeightKg] = await Promise.all([
      this.firstDay(userId),
      signedUrlOrNull(this.storage, entry?.photoKey ?? null),
      isToday ? this.weightBefore(userId, date) : null,
    ]);
    return {
      date,
      dayNumber: dayNumber(firstDay, date),
      isToday,
      completedCount,
      done: completedCount === TASK_COUNT,
      previousWeightKg,
      entry: { ...values, photoUrl },
    };
  }

  private async weightBefore(userId: string, date: string): Promise<number | null> {
    const entry = await this.prisma.dailyEntry.findFirst({
      where: { userId, date: { lt: dayToDate(date) }, weightKg: { not: null } },
      orderBy: { date: 'desc' },
      select: { weightKg: true },
    });
    return entry?.weightKg ? Number(entry.weightKg) : null;
  }

  /** DAY 1 in Europe/Berlin: the day of the last tracker reset, else the day of registration. */
  private async firstDay(userId: string): Promise<string> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { createdAt: true, trackerResetAt: true },
    });
    return berlinDay(user.trackerResetAt ?? user.createdAt);
  }

  private assertToday(date: string): void {
    if (date !== this.today()) {
      throw new ForbiddenException({ code: 'DAY_LOCKED', message: 'Only today can be changed' });
    }
  }

  today(): string {
    return berlinDay(this.clock());
  }

  /** Today or a past day since DAY 1 (read-only unless it is today). */
  async getDay(userId: string, date: string): Promise<DayView> {
    const today = this.today();
    if (date !== today) {
      const firstDay = await this.firstDay(userId);
      if (daysBetween(firstDay, date) < 0 || daysBetween(date, today) < 0) {
        throw new NotFoundException({ code: 'DAY_NOT_AVAILABLE', message: 'Only days since DAY 1 up to today' });
      }
    }
    const entry = await this.prisma.dailyEntry.findUnique({
      where: { userId_date: { userId, date: dayToDate(date) } },
    });
    return this.toDayView(userId, date, entry);
  }

  /** Changes are only allowed for today in Europe/Berlin (ADR-3). */
  async update(userId: string, date: string, input: UpdateEntryInput): Promise<DayView> {
    this.assertToday(date);

    const data = {
      ...(input.pagesRead !== undefined && { pagesRead: input.pagesRead }),
      ...(input.weightKg !== undefined && { weightKg: input.weightKg }),
      ...(input.sport !== undefined && {
        sportType: input.sport?.type ?? null,
        sportMinutes: input.sport?.minutes ?? null,
      }),
      ...(input.mobilityMinutes !== undefined && { mobilityMinutes: input.mobilityMinutes }),
    };

    const entry = await this.prisma.dailyEntry.upsert({
      where: { userId_date: { userId, date: dayToDate(date) } },
      create: { userId, date: dayToDate(date), ...data },
      update: data,
    });
    return this.toDayView(userId, date, entry);
  }

  /** Uploads or replaces today's photo (F3). The old file is deleted afterwards. */
  async setPhoto(userId: string, date: string, upload: Buffer): Promise<DayView> {
    this.assertToday(date);
    if (!this.storage.enabled) {
      throw new ServiceUnavailableException({ code: 'STORAGE_DISABLED', message: 'Photo upload is not available' });
    }
    const image = await processDailyPhoto(upload, dayNumber(await this.firstDay(userId), date));
    const key = dailyPhotoKey(userId, date);
    await this.storage.put(key, image, 'image/jpeg');

    const where = { userId_date: { userId, date: dayToDate(date) } };
    const previous = await this.prisma.dailyEntry.findUnique({ where, select: { photoKey: true } });
    const entry = await this.prisma.dailyEntry.upsert({
      where,
      create: { userId, date: dayToDate(date), photoKey: key },
      update: { photoKey: key },
    });
    if (previous?.photoKey) await this.storage.delete(previous.photoKey);
    return this.toDayView(userId, date, entry);
  }

  async removePhoto(userId: string, date: string): Promise<DayView> {
    this.assertToday(date);
    const where = { userId_date: { userId, date: dayToDate(date) } };
    const existing = await this.prisma.dailyEntry.findUnique({ where });
    if (!existing?.photoKey) return this.toDayView(userId, date, existing);
    const entry = await this.prisma.dailyEntry.update({ where, data: { photoKey: null } });
    await this.storage.delete(existing.photoKey);
    return this.toDayView(userId, date, entry);
  }

  /**
   * Starts a new series (F12): deletes all entries including today's and all daily
   * photos, and makes today DAY 1. Profile picture and friendships stay.
   */
  async reset(userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.dailyEntry.deleteMany({ where: { userId } }),
      this.prisma.user.update({ where: { id: userId }, data: { trackerResetAt: this.clock() } }),
    ]);
    // After the database, so no entry ever points at a deleted photo
    await this.storage.deletePrefix(dailyPhotoPrefix(userId));
  }

  /** Calendar, counters and weights for the stats tab. */
  async history(userId: string): Promise<HistoryView> {
    const [firstDay, entries] = await Promise.all([
      this.firstDay(userId),
      this.prisma.dailyEntry.findMany({ where: { userId }, orderBy: { date: 'asc' } }),
    ]);
    const today = this.today();
    const tracked = entries
      .map((entry) => ({ date: entry.date.toISOString().slice(0, 10), values: toEntryValues(entry) }))
      .filter(({ date }) => daysBetween(firstDay, date) >= 0 && daysBetween(date, today) >= 0);
    const days = tracked
      .map(({ date, values }) => ({ date, completedCount: countCompleted(values) }))
      .filter((day) => day.completedCount > 0);
    const weights = tracked.flatMap(({ date, values }) =>
      values.weightKg === null ? [] : [{ dayNumber: dayNumber(firstDay, date), weightKg: values.weightKg }],
    );
    const counts = new Map(days.map((day) => [day.date, day.completedCount]));
    return { firstDay, today, days, weights, summary: summarize(firstDay, today, counts) };
  }
}
