import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../common/clock.js';
import type { DailyEntry } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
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
  entry: EntryValues;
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

function toDayView(date: string, entry: DailyEntry | null): DayView {
  const values = toEntryValues(entry);
  const completedCount = countCompleted(values);
  return { date, completedCount, done: completedCount === TASK_COUNT, entry: values };
}

@Injectable()
export class EntriesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  today(): string {
    return berlinDay(this.clock());
  }

  async getDay(userId: string, date: string): Promise<DayView> {
    const entry = await this.prisma.dailyEntry.findUnique({
      where: { userId_date: { userId, date: dayToDate(date) } },
    });
    return toDayView(date, entry);
  }

  /** Changes are only allowed for today in Europe/Berlin (ADR-3). */
  async update(userId: string, date: string, input: UpdateEntryInput): Promise<DayView> {
    if (date !== this.today()) {
      throw new ForbiddenException({ code: 'DAY_LOCKED', message: 'Only today can be changed' });
    }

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
    return toDayView(date, entry);
  }
}
