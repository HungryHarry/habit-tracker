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

/** `YYYY-MM-DD` as a Date at 00:00 UTC, the form Prisma uses for `@db.Date`. */
export function dayToDate(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

export function isValidDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = dayToDate(day);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
}
