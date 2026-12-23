import { berlinDay, berlinTime, isValidDay } from './berlin-day.js';

describe('berlinDay', () => {
  it('uses the Berlin calendar day, not UTC', () => {
    // 23:30 UTC on 21 Dec is already 00:30 on 22 Dec in Berlin (UTC+1)
    expect(berlinDay(new Date('2026-12-21T23:30:00Z'))).toBe('2026-12-22');
    expect(berlinDay(new Date('2026-12-21T22:59:59Z'))).toBe('2026-12-21');
  });

  it('handles summer time (UTC+2)', () => {
    expect(berlinDay(new Date('2026-07-01T21:59:59Z'))).toBe('2026-07-01');
    expect(berlinDay(new Date('2026-07-01T22:00:00Z'))).toBe('2026-07-02');
  });
});

describe('isValidDay', () => {
  it('accepts real dates only', () => {
    expect(isValidDay('2026-12-21')).toBe(true);
    expect(isValidDay('2026-02-30')).toBe(false);
    expect(isValidDay('21.12.2026')).toBe(false);
  });
});

describe('berlinTime', () => {
  it('follows summer and winter time', () => {
    expect(berlinTime(new Date('2026-12-21T19:05:00Z'))).toEqual({ hour: 20, minute: 5 });
    expect(berlinTime(new Date('2026-07-21T19:05:00Z'))).toEqual({ hour: 21, minute: 5 });
    expect(berlinTime(new Date('2026-12-21T23:00:00Z'))).toEqual({ hour: 0, minute: 0 });
  });
});
