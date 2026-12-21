import { z } from 'zod';

/** Search starts at 3 characters (PROJECT.md, question 12). */
export const searchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Search needs at least 3 characters')
    .max(20)
    .regex(/^[a-z0-9._]+$/, 'Only a-z, 0-9, dot and underscore'),
});
export type SearchQuery = z.infer<typeof searchQuerySchema>;

export const friendRequestSchema = z.object({
  username: z.string().trim().toLowerCase().min(1).max(20),
});
export type FriendRequestInput = z.infer<typeof friendRequestSchema>;
