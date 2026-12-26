import { dayNumber, dayStatus, habitScore, summarize } from './history.js';

describe('dayNumber', () => {
  it('starts with DAY 1 on the day of registration', () => {
    expect(dayNumber('2026-12-20', '2026-12-20')).toBe(1);
    expect(dayNumber('2026-12-20', '2026-12-21')).toBe(2);
    expect(dayNumber('2026-11-30', '2027-01-01')).toBe(33);
  });
});

describe('dayStatus', () => {
  it('splits by completed tasks', () => {
    expect(dayStatus(5)).toBe('done');
    expect(dayStatus(1)).toBe('partial');
    expect(dayStatus(4)).toBe('partial');
    expect(dayStatus(0)).toBe('missed');
  });
});

describe('habitScore', () => {
  it('is the average share of completed tasks', () => {
    expect(habitScore(25, 10)).toBe(50);
    expect(habitScore(330, 66)).toBe(100);
    expect(habitScore(0, 3)).toBe(0);
  });

  it('rounds down, so a level is not reached too early', () => {
    expect(habitScore(13, 3)).toBe(86);
    expect(habitScore(199, 50)).toBe(79);
  });

  it('is 0 while no day counts yet', () => {
    expect(habitScore(0, 0)).toBe(0);
  });
});

describe('summarize', () => {
  const counts = new Map([
    ['2026-12-18', 5],
    ['2026-12-19', 2],
  ]);

  it('counts finished days and leaves an open today out', () => {
    expect(summarize('2026-12-18', '2026-12-21', counts)).toEqual({ total: 3, done: 1, partial: 1, missed: 1, score: 46 });
  });

  it('leaves the tasks of an open today out of the score', () => {
    const withToday = new Map([...counts, ['2026-12-21', 4]]);
    expect(summarize('2026-12-18', '2026-12-21', withToday)).toMatchObject({ total: 3, score: 46 });
  });

  it('counts today as soon as it is done', () => {
    const withToday = new Map([...counts, ['2026-12-21', 5]])
    expect(summarize('2026-12-18', '2026-12-21', withToday)).toEqual({ total: 4, done: 2, partial: 1, missed: 1, score: 60 });
  });

  it('is empty on the day of registration', () => {
    expect(summarize('2026-12-21', '2026-12-21', new Map())).toEqual({ total: 0, done: 0, partial: 0, missed: 0, score: 0 });
  });
});
