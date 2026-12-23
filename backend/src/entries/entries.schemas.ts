import { z } from 'zod';

const minutes = z.number().int().min(1).max(1440);

/**
 * Partial update of today's entry. A field that is left out stays as it is;
 * `null` clears it. The photo is set via its own upload endpoint (later).
 */
export const updateEntrySchema = z
  .object({
    pagesRead: z.number().int().min(1).max(2000).nullable(),
    weightKg: z
      .number()
      .min(20)
      .max(400)
      .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, {
        message: 'At most 2 decimal places',
      })
      .nullable(),
    sport: z.object({ type: z.string().trim().min(1).max(50), minutes }).nullable(),
    mobilityMinutes: minutes.nullable(),
    /** Own habits by id; the limits depend on the unit and are checked in the service */
    habitValues: z.record(z.uuid(), z.number().nullable()).refine((values) => Object.keys(values).length > 0),
  })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update' });

export type UpdateEntryInput = z.infer<typeof updateEntrySchema>;
