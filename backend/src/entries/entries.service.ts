import { ForbiddenException, Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CLOCK, type Clock } from '../common/clock.js';
import type { DailyEntry } from '../generated/prisma/client.js';
import { processImage } from '../photos/image.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { dailyPhotoKey, signedUrlOrNull } from '../storage/photo-keys.js';
import { PHOTO_STORAGE, type PhotoStorage } from '../storage/photo-storage.js';
import { berlinDay, dayToDate } from './berlin-day.js';
import type { UpdateEntryInput } from './entries.schemas.js';

export const TASK_COUNT = 5;

export type EntryValues = {
  pagesRead: number | null;
  hasPhoto: boolean;
  weightKg: number | null;
  sport: { type: string; minutes: number } | null;
  mobilityMinutes: number | null;
};

export type DayView = {
  date: string;
  completedCount: number;
  done: boolean;
  entry: EntryValues & {
    /** Short-lived signed link to the daily photo; only ever sent to its owner. */
    photoUrl: string | null;
  };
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

  private async toDayView(date: string, entry: DailyEntry | null): Promise<DayView> {
    const values = toEntryValues(entry);
    const completedCount = countCompleted(values);
    const photoUrl = await signedUrlOrNull(this.storage, entry?.photoKey ?? null);
    return { date, completedCount, done: completedCount === TASK_COUNT, entry: { ...values, photoUrl } };
  }

  private assertToday(date: string): void {
    if (date !== this.today()) {
      throw new ForbiddenException({ code: 'DAY_LOCKED', message: 'Only today can be changed' });
    }
  }

  today(): string {
    return berlinDay(this.clock());
  }

  async getDay(userId: string, date: string): Promise<DayView> {
    const entry = await this.prisma.dailyEntry.findUnique({
      where: { userId_date: { userId, date: dayToDate(date) } },
    });
    return this.toDayView(date, entry);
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
    return this.toDayView(date, entry);
  }

  /** Uploads or replaces today's photo (F3). The old file is deleted afterwards. */
  async setPhoto(userId: string, date: string, upload: Buffer): Promise<DayView> {
    this.assertToday(date);
    if (!this.storage.enabled) {
      throw new ServiceUnavailableException({ code: 'STORAGE_DISABLED', message: 'Photo upload is not available' });
    }
    const image = await processImage(upload, 'daily');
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
    return this.toDayView(date, entry);
  }

  async removePhoto(userId: string, date: string): Promise<DayView> {
    this.assertToday(date);
    const where = { userId_date: { userId, date: dayToDate(date) } };
    const existing = await this.prisma.dailyEntry.findUnique({ where });
    if (!existing?.photoKey) return this.toDayView(date, existing);
    const entry = await this.prisma.dailyEntry.update({ where, data: { photoKey: null } });
    await this.storage.delete(existing.photoKey);
    return this.toDayView(date, entry);
  }
}
