import { z } from 'zod';
import { HABIT_COUNT } from './catalog.js';

export const createHabitSchema = z
  .object({
    name: z.string().trim().min(1).max(40),
    unit: z.string().trim().min(1).max(20),
  })
  .strict();

export type CreateHabitInput = z.infer<typeof createHabitSchema>;

/** Exactly 5 different habits: keys of built-in ones and ids of own ones. */
export const selectHabitsSchema = z
  .object({
    habits: z
      .array(z.string().max(36))
      .length(HABIT_COUNT)
      .refine((habits) => new Set(habits).size === habits.length, { message: 'Habits must be different' }),
  })
  .strict();

export type SelectHabitsInput = z.infer<typeof selectHabitsSchema>;
