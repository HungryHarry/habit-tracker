import { z } from 'zod';
import { isPushEndpoint } from '../push/push.schemas.js';

export const USERNAME_PATTERN = /^[a-z0-9._]{4,20}$/;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(USERNAME_PATTERN, 'Username must be 4-20 characters: a-z, 0-9, dot or underscore');

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

export const newPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters');

export const registerSchema = z.object({
  inviteCode: z.string().trim().toUpperCase().min(1).max(32),
  username: usernameSchema,
  email: emailSchema,
  password: newPasswordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: newPasswordSchema,
  /** Push address of this device, which stays registered; all others are signed out */
  pushEndpoint: z.string().max(1000).refine(isPushEndpoint).optional(),
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const updateMeSchema = z.strictObject({
  darkMode: z.boolean(),
});
export type UpdateMeInput = z.infer<typeof updateMeSchema>;

export const deleteAccountSchema = z.object({
  password: z.string().min(1).max(128),
});
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
