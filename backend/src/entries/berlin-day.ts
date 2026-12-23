/** Time zone that defines a "day" in the MVP (see docs/ARCHITECTURE.md). */
export const DAY_TIME_ZONE = 'Europe/Berlin';

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: DAY_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The calendar day of `now` in Europe/Berlin as `YYYY-MM-DD`. */
export function berlinDay(now: Date): string {
  return formatter.format(now);
}

const timeFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: DAY_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** The time of `now` in Europe/Berlin. */
export function berlinTime(now: Date): { hour: number; minute: number } {
  const [hour, minute] = timeFormatter.format(now).split(':').map(Number);
  return { hour, minute };
}

/** `YYYY-MM-DD` as a Date at 00:00 UTC, the form Prisma uses for `@db.Date`. */
export function dayToDate(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

export function isValidDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = dayToDate(day);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from `from` to `to` (both `YYYY-MM-DD`); negative if `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((dayToDate(to).getTime() - dayToDate(from).getTime()) / DAY_MS);
}

/** `day` shifted by `amount` days, as `YYYY-MM-DD`. */
export function addDays(day: string, amount: number): string {
  return new Date(dayToDate(day).getTime() + amount * DAY_MS).toISOString().slice(0, 10);
}
