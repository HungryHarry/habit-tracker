import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { CLOCK, type Clock } from '../common/clock.js';
import type { DailyEntry, HabitSelection } from '../generated/prisma/client.js';
import { builtInHabit, countCompleted, isDone, isValidValue, selectionOn, valueRule, type EntryRow, type ValueRule } from '../habits/catalog.js';
import { HabitsService, lockUser } from '../habits/habits.service.js';
import { processDailyPhoto } from '../photos/image.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { dailyPhotoKey, dailyPhotoPrefix, signedUrlOrNull } from '../storage/photo-keys.js';
import { PHOTO_STORAGE, type PhotoStorage } from '../storage/photo-storage.js';
import { berlinDay, daysBetween, dayToDate } from './berlin-day.js';
import type { UpdateEntryInput } from './entries.schemas.js';
import { dayNumber, summarize, TASK_COUNT, type HistorySummary } from './history.js';

export type EntryValues = {
  pagesRead: number | null;
  hasPhoto: boolean;
  weightKg: number | null;
  sport: { type: string; minutes: number } | null;
  mobilityMinutes: number | null;
};

/** One of the 5 habits that applied on a day. */
export type DayHabit = {
  /** Key of a built-in habit or id of an own one */
  key: string;
  name: string;
  unit: string;
  own: boolean;
  /** Stays true when the value was deleted because the habit was deselected later */
  done: boolean;
  /** Only for own habits; built-in ones have their values in `entry` */
  value: number | null;
  /** Which values an own habit accepts */
  rule: ValueRule | null;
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
  habits: DayHabit[];
  entry: EntryValues & {
    /** Short-lived signed link to the daily photo; only ever sent to its owner. */
    photoUrl: string | null;
  };
};

export type PhotosView = {
  /** Short-lived signed links; only ever sent to their owner */
  photos: { dayNumber: number; url: string }[];
};

export type CategoryView = {
  /** Key of a built-in habit or id of an own one */
  key: string;
  name: string;
  unit: string;
  own: boolean;
  /** Oldest first */
  values: { dayNumber: number; value: number }[];
};

export type HistoryView = {
  /** First tracked day (DAY 1) and today, both `YYYY-MM-DD` in Europe/Berlin */
  firstDay: string;
  today: string;
  /** Days with at least one task done; all other days in the range have 0 */
  days: { date: string; completedCount: number }[];
  /** Days with a weight entry since DAY 1, oldest first */
  weights: { dayNumber: number; weightKg: number }[];
  /** Daily photos since DAY 1, also from days when the habit was selected and is not any more */
  photoCount: number;
  /** Values of the current habits with at least one entry since DAY 1, without weight and photo */
  categories: CategoryView[];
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

@Injectable()
export class EntriesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PHOTO_STORAGE) private readonly storage: PhotoStorage,
    private readonly habits: HabitsService,
  ) {}

  private async toDayView(userId: string, date: string, entry: EntryRow | null): Promise<DayView> {
    const isToday = date === this.today();
    const [firstDay, selections, photoUrl, previousWeightKg] = await Promise.all([
      this.firstDay(userId),
      this.selections(userId),
      signedUrlOrNull(this.storage, entry?.photoKey ?? null),
      isToday ? this.weightBefore(userId, date) : null,
    ]);
    const selection = selectionOn(selections, date);
    const completedCount = countCompleted(entry, selection);
    return {
      date,
      dayNumber: dayNumber(firstDay, date),
      isToday,
      completedCount,
      done: completedCount === TASK_COUNT,
      previousWeightKg,
      habits: await this.dayHabits(userId, selection, entry),
      entry: { ...toEntryValues(entry), photoUrl },
    };
  }

  private selections(userId: string): Promise<HabitSelection[]> {
    return this.prisma.habitSelection.findMany({ where: { userId } });
  }

  private async dayHabits(userId: string, selection: string[], entry: EntryRow | null): Promise<DayHabit[]> {
    const ownKeys = selection.filter((key) => !builtInHabit(key));
    // Including deleted ones: past days still show their names
    const own = ownKeys.length === 0 ? [] : await this.prisma.habit.findMany({ where: { userId, id: { in: ownKeys } } });
    return selection.flatMap((key): DayHabit[] => {
      const done = isDone(entry, key);
      const builtIn = builtInHabit(key);
      if (builtIn) return [{ ...builtIn, own: false, done, value: null, rule: null }];
      const habit = own.find(({ id }) => id === key);
      if (!habit) return [];
      const value = entry?.habitValues.find(({ habitId }) => habitId === key)?.value;
      return [{ key, name: habit.name, unit: habit.unit, own: true, done, value: value ? Number(value) : null, rule: valueRule(habit.unit) }];
    });
  }

  private assertSelected(selection: string[], keys: string[]): void {
    if (!keys.every((key) => selection.includes(key))) {
      throw new ConflictException({ code: 'HABIT_NOT_SELECTED', message: 'This is not one of your 5 habits' });
    }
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
      include: { habitValues: true },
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

    const values = Object.entries(input.habitValues ?? {});

    const entry = await this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      this.assertSelected(await this.habits.current(tx, userId), changedHabits(input));
      if (values.length > 0) {
        const own = await tx.habit.findMany({ where: { userId, id: { in: values.map(([id]) => id) } } });
        const valid = values.every(([id, value]) => value === null || isValidValue(own.find((habit) => habit.id === id)?.unit ?? '', value));
        if (!valid) throw new BadRequestException({ code: 'INVALID_VALUE', message: 'Value is not possible for this unit' });
      }

      const { id: entryId } = await tx.dailyEntry.upsert({
        where: { userId_date: { userId, date: dayToDate(date) } },
        create: { userId, date: dayToDate(date), ...data },
        update: data,
      });
      for (const [habitId, value] of values) {
        if (value === null) {
          await tx.habitValue.deleteMany({ where: { entryId, habitId } });
        } else {
          await tx.habitValue.upsert({
            where: { entryId_habitId: { entryId, habitId } },
            create: { entryId, habitId, value },
            update: { value },
          });
        }
      }
      return tx.dailyEntry.findUniqueOrThrow({ where: { id: entryId }, include: { habitValues: true } });
    });
    return this.toDayView(userId, date, entry);
  }

  /** Uploads or replaces today's photo (F3). The old file is deleted afterwards. */
  async setPhoto(userId: string, date: string, upload: Buffer): Promise<DayView> {
    this.assertToday(date);
    if (!this.storage.enabled) {
      throw new ServiceUnavailableException({ code: 'STORAGE_DISABLED', message: 'Photo upload is not available' });
    }
    this.assertSelected(await this.habits.current(this.prisma, userId), ['photo']);
    const image = await processDailyPhoto(upload, dayNumber(await this.firstDay(userId), date));
    const key = dailyPhotoKey(userId, date);
    await this.storage.put(key, image, 'image/jpeg');

    const where = { userId_date: { userId, date: dayToDate(date) } };
    const previous = await this.prisma.dailyEntry.findUnique({ where, select: { photoKey: true } });
    const entry = await this.prisma.dailyEntry.upsert({
      where,
      create: { userId, date: dayToDate(date), photoKey: key },
      update: { photoKey: key },
      include: { habitValues: true },
    });
    if (previous?.photoKey) await this.storage.delete(previous.photoKey);
    return this.toDayView(userId, date, entry);
  }

  async removePhoto(userId: string, date: string): Promise<DayView> {
    this.assertToday(date);
    const where = { userId_date: { userId, date: dayToDate(date) } };
    const existing = await this.prisma.dailyEntry.findUnique({ where, include: { habitValues: true } });
    if (!existing?.photoKey) return this.toDayView(userId, date, existing);
    const entry = await this.prisma.dailyEntry.update({ where, data: { photoKey: null }, include: { habitValues: true } });
    await this.storage.delete(existing.photoKey);
    return this.toDayView(userId, date, entry);
  }

  /**
   * Starts a new series (F12): deletes all entries including today's and all daily
   * photos, and makes today DAY 1. Profile picture, friendships and the 5 habits stay.
   */
  async reset(userId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const habits = await this.habits.current(tx, userId);
      await tx.dailyEntry.deleteMany({ where: { userId } });
      // Older selections and deleted habits were only kept for the past days
      await tx.habitSelection.deleteMany({ where: { userId } });
      await tx.habitSelection.create({ data: { userId, fromDate: dayToDate(this.today()), habits } });
      await tx.habit.deleteMany({ where: { userId, deletedAt: { not: null } } });
      await tx.user.update({ where: { id: userId }, data: { trackerResetAt: this.clock() } });
    });
    // After the database, so no entry ever points at a deleted photo
    await this.storage.deletePrefix(dailyPhotoPrefix(userId));
  }

  /** All daily photos since DAY 1, oldest first, for the slideshow (F16). Also when the habit is deselected by now. */
  async photos(userId: string): Promise<PhotosView> {
    const firstDay = await this.firstDay(userId);
    const entries = await this.prisma.dailyEntry.findMany({
      where: { userId, date: { gte: dayToDate(firstDay), lte: dayToDate(this.today()) }, photoKey: { not: null } },
      select: { date: true, photoKey: true },
      orderBy: { date: 'asc' },
    });
    const photos = await Promise.all(
      entries.map(async ({ date, photoKey }) => ({
        dayNumber: dayNumber(firstDay, date.toISOString().slice(0, 10)),
        url: await signedUrlOrNull(this.storage, photoKey),
      })),
    );
    return { photos: photos.flatMap(({ dayNumber, url }) => (url ? [{ dayNumber, url }] : [])) };
  }

  /** What the stats tab adds up per habit (F17). Values of deselected habits are already deleted (ADR-15). */
  private async categories(userId: string, selection: string[], entries: { day: number; entry: EntryRow }[]): Promise<CategoryView[]> {
    const ownKeys = selection.filter((key) => !builtInHabit(key));
    const own = ownKeys.length === 0 ? [] : await this.prisma.habit.findMany({ where: { userId, id: { in: ownKeys } } });
    return selection.flatMap((key): CategoryView[] => {
      if (key === 'weight' || key === 'photo') return [];
      const habit = builtInHabit(key) ?? own.find(({ id }) => id === key);
      const values = entries.flatMap(({ day, entry }) => {
        const value = habitNumber(entry, key);
        return value === null ? [] : [{ dayNumber: day, value }];
      });
      if (!habit || values.length === 0) return [];
      return [{ key, name: habit.name, unit: habit.unit, own: !builtInHabit(key), values }];
    });
  }

  /** Calendar, counters and the values per habit for the stats tab. */
  async history(userId: string): Promise<HistoryView> {
    const [firstDay, selections, entries] = await Promise.all([
      this.firstDay(userId),
      this.selections(userId),
      this.prisma.dailyEntry.findMany({ where: { userId }, orderBy: { date: 'asc' }, include: { habitValues: true } }),
    ]);
    const today = this.today();
    const tracked = entries
      .map((entry) => ({ date: entry.date.toISOString().slice(0, 10), entry }))
      .filter(({ date }) => daysBetween(firstDay, date) >= 0 && daysBetween(date, today) >= 0);
    const days = tracked
      .map(({ date, entry }) => ({ date, completedCount: countCompleted(entry, selectionOn(selections, date)) }))
      .filter((day) => day.completedCount > 0);
    const weights = tracked.flatMap(({ date, entry }) =>
      entry.weightKg === null ? [] : [{ dayNumber: dayNumber(firstDay, date), weightKg: Number(entry.weightKg) }],
    );
    const counts = new Map(days.map((day) => [day.date, day.completedCount]));
    const photoCount = tracked.filter(({ entry }) => entry.photoKey !== null).length;
    const categories = await this.categories(
      userId,
      selectionOn(selections, today),
      tracked.map(({ date, entry }) => ({ day: dayNumber(firstDay, date), entry })),
    );
    return { firstDay, today, days, weights, photoCount, categories, summary: summarize(firstDay, today, counts) };
  }
}

/** Value of a habit that can be added up over the days. */
function habitNumber(entry: EntryRow, key: string): number | null {
  switch (key) {
    case 'reading':
      return entry.pagesRead;
    case 'sport':
      return entry.sportMinutes;
    case 'mobility':
      return entry.mobilityMinutes;
    default: {
      const value = entry.habitValues.find(({ habitId }) => habitId === key)?.value;
      return value === undefined ? null : Number(value);
    }
  }
}

/** Keys of the habits an update changes. */
function changedHabits(input: UpdateEntryInput): string[] {
  return [
    ...(input.pagesRead !== undefined ? ['reading'] : []),
    ...(input.weightKg !== undefined ? ['weight'] : []),
    ...(input.sport !== undefined ? ['sport'] : []),
    ...(input.mobilityMinutes !== undefined ? ['mobility'] : []),
    ...Object.keys(input.habitValues ?? {}),
  ];
}
