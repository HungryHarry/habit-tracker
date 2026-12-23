import { z } from 'zod';

type HourRange = { min: number; max: number };

/** Hours a reminder can be set to. The cron job runs in exactly these hours (ADR-17). */
export const REMINDER_HOURS = {
  wakeup: { min: 5, max: 11 },
  evening: { min: 17, max: 23 },
} as const satisfies Record<string, HourRange>;

/**
 * Push services of the browsers. The backend sends requests to the endpoint a
 * client names, so any other address must be rejected (SSRF).
 */
const PUSH_HOSTS = ['push.apple.com', 'fcm.googleapis.com', 'push.services.mozilla.com', 'notify.windows.com'];

export function isPushEndpoint(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname, port, username, password } = new URL(value);
  return (
    protocol === 'https:' &&
    port === '' &&
    username === '' &&
    password === '' &&
    PUSH_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`))
  );
}

const endpoint = z.string().max(1000).refine(isPushEndpoint, { message: 'Unknown push service' });

/** base64url text that stands for exactly `bytes` bytes */
const key = (bytes: number) =>
  z
    .string()
    .max(200)
    .regex(/^[\w-]+=*$/)
    .refine((value) => Buffer.from(value, 'base64url').length === bytes, { message: `Must be ${bytes} bytes` });

const hour = ({ min, max }: HourRange) => z.number().int().min(min).max(max);

export const pushSettingsSchema = z
  .object({
    wakeup: z.boolean(),
    wakeupHour: hour(REMINDER_HOURS.wakeup),
    evening: z.boolean(),
    eveningHour: hour(REMINDER_HOURS.evening),
    friendRequests: z.boolean(),
  })
  .strict();

export type PushSettings = z.infer<typeof pushSettingsSchema>;

/** Everything is off until the user turns it on. */
export const DEFAULT_PUSH_SETTINGS: PushSettings = {
  wakeup: false,
  wakeupHour: 7,
  evening: false,
  eveningHour: 20,
  friendRequests: false,
};

/** Endpoint of the asking device; null when it has no push subscription yet. */
export const readDeviceSchema = z.object({ endpoint: endpoint.nullable() }).strict();

export type ReadDeviceInput = z.infer<typeof readDeviceSchema>;

export const saveDeviceSchema = z
  .object({
    subscription: z.object({ endpoint, keys: z.object({ p256dh: key(65), auth: key(16) }).strict() }).strict(),
    settings: pushSettingsSchema,
  })
  .strict();

export type SaveDeviceInput = z.infer<typeof saveDeviceSchema>;
