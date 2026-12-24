import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CLOCK, type Clock } from '../common/clock.js';
import { berlinDay, dayToDate } from '../entries/berlin-day.js';
import type { Habit, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BUILT_IN_HABITS, builtInHabit, isDone, MAX_OWN_HABITS, selectionOn, valueRule, type DayHabit, type EntryRow } from './catalog.js';
import type { CreateHabitInput } from './habits.schemas.js';

export type HabitsView = {
  habits: {
    /** Key of a built-in habit or id of an own one */
    key: string;
    name: string;
    unit: string;
    own: boolean;
    selected: boolean;
  }[];
  maxOwn: number;
};

/** Columns to empty when a built-in habit is deselected. Daily photos are kept on purpose (ADR-15). */
const VALUE_COLUMNS: Record<string, { done: Prisma.DailyEntryWhereInput; empty: Prisma.DailyEntryUpdateManyMutationInput }> = {
  reading: { done: { pagesRead: { not: null } }, empty: { pagesRead: null } },
  weight: { done: { weightKg: { not: null } }, empty: { weightKg: null } },
  sport: { done: { sportType: { not: null }, sportMinutes: { not: null } }, empty: { sportType: null, sportMinutes: null } },
  mobility: { done: { mobilityMinutes: { not: null } }, empty: { mobilityMinutes: null } },
};

/** Changes to a user's habits and values wait for each other, so limits and selection stay correct. */
export async function lockUser(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
}

@Injectable()
export class HabitsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  private today(): string {
    return berlinDay(this.clock());
  }

  async list(userId: string): Promise<HabitsView> {
    const [own, selected] = await Promise.all([ownHabits(this.prisma, userId), this.current(this.prisma, userId)]);
    return {
      habits: [...BUILT_IN_HABITS.map((habit) => ({ ...habit, own: false })), ...own.map((habit) => ({ ...pick(habit), own: true }))].map(
        (habit) => ({ ...habit, selected: selected.includes(habit.key) }),
      ),
      maxOwn: MAX_OWN_HABITS,
    };
  }

  /** The 5 habits that apply today. */
  async current(db: Prisma.TransactionClient, userId: string): Promise<string[]> {
    return selectionOn(await db.habitSelection.findMany({ where: { userId } }), this.today());
  }

  /** The habits of a day as shown to users, in the order of the selection. */
  async ofDay(userId: string, selection: string[], entry: EntryRow | null): Promise<DayHabit[]> {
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

  async create(userId: string, input: CreateHabitInput): Promise<HabitsView> {
    await this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const own = await ownHabits(tx, userId);
      if (own.length >= MAX_OWN_HABITS) {
        throw new ConflictException({ code: 'HABIT_LIMIT', message: `At most ${MAX_OWN_HABITS} own habits` });
      }
      const name = input.name.toLowerCase();
      if ([...BUILT_IN_HABITS, ...own].some((habit) => habit.name.toLowerCase() === name)) {
        throw new ConflictException({ code: 'HABIT_EXISTS', message: 'There is already a habit with this name' });
      }
      await tx.habit.create({ data: { userId, name: input.name, unit: input.unit } });
    });
    return this.list(userId);
  }

  /** Only possible while the habit is not one of the current 5. */
  async remove(userId: string, id: string): Promise<HabitsView> {
    await this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const habit = await tx.habit.findFirst({ where: { id, userId, deletedAt: null }, select: { id: true } });
      if (!habit) throw new NotFoundException({ code: 'HABIT_NOT_FOUND', message: 'Habit not found' });
      if ((await this.current(tx, userId)).includes(id)) {
        throw new ConflictException({ code: 'HABIT_IN_USE', message: 'Deselect the habit first' });
      }
      await tx.habit.update({ where: { id }, data: { deletedAt: this.clock() } });
    });
    return this.list(userId);
  }

  /**
   * Replaces the 5 habits from today on. The values of deselected habits are
   * deleted; past days only remember that the habit was done, so the calendar
   * does not change. Daily photos are kept.
   */
  async select(userId: string, habits: string[]): Promise<HabitsView> {
    await this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const own = await ownHabits(tx, userId);
      if (!habits.every((key) => builtInHabit(key) || own.some((habit) => habit.id === key))) {
        throw new BadRequestException({ code: 'UNKNOWN_HABIT', message: 'Unknown habit' });
      }
      const removed = (await this.current(tx, userId)).filter((key) => !habits.includes(key));
      if (removed.length === 0) return;

      const today = dayToDate(this.today());
      for (const key of removed) await clearValues(tx, userId, key, today);

      // Same order as in the list, no matter in which order they were ticked
      const order = [...BUILT_IN_HABITS.map((habit) => habit.key as string), ...own.map((habit) => habit.id)];
      const sorted = order.filter((key) => habits.includes(key));
      await tx.habitSelection.upsert({
        where: { userId_fromDate: { userId, fromDate: today } },
        create: { userId, fromDate: today, habits: sorted },
        update: { habits: sorted },
      });
    });
    return this.list(userId);
  }
}

function pick(habit: Habit) {
  return { key: habit.id, name: habit.name, unit: habit.unit };
}

function ownHabits(db: Prisma.TransactionClient, userId: string): Promise<Habit[]> {
  return db.habit.findMany({ where: { userId, deletedAt: null }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
}

async function clearValues(tx: Prisma.TransactionClient, userId: string, key: string, today: Date): Promise<void> {
  if (key === 'photo') return;
  const past = { userId, date: { lt: today } };
  const columns = VALUE_COLUMNS[key];
  if (columns) {
    await tx.dailyEntry.updateMany({ where: { ...past, ...columns.done }, data: { ...columns.empty, clearedHabits: { push: key } } });
    await tx.dailyEntry.updateMany({ where: { userId, date: today }, data: columns.empty });
    return;
  }
  await tx.dailyEntry.updateMany({
    where: { ...past, habitValues: { some: { habitId: key } } },
    data: { clearedHabits: { push: key } },
  });
  await tx.habitValue.deleteMany({ where: { habitId: key, entry: { userId } } });
}
