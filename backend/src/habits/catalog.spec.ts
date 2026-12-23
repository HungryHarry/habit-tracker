import { countCompleted, DEFAULT_SELECTION, isDone, isValidValue, selectionOn, type EntryRow } from './catalog.js';

const row = (values: Record<string, unknown>) =>
  ({
    pagesRead: null, photoKey: null, weightKg: null, sportType: null, sportMinutes: null, mobilityMinutes: null,
    clearedHabits: [], habitValues: [],
    ...values,
  }) as unknown as EntryRow;

describe('selectionOn', () => {
  const selections = [
    { fromDate: new Date('2026-12-22T00:00:00Z'), habits: ['b'] },
    { fromDate: new Date('2026-12-20T00:00:00Z'), habits: ['a'] },
  ];

  it('uses the latest selection up to that day, before that the built-in habits', () => {
    expect(selectionOn(selections, '2026-12-19')).toEqual(DEFAULT_SELECTION);
    expect(selectionOn(selections, '2026-12-20')).toEqual(['a']);
    expect(selectionOn(selections, '2026-12-21')).toEqual(['a']);
    expect(selectionOn(selections, '2026-12-23')).toEqual(['b']);
  });
});

describe('countCompleted', () => {
  it('counts values, cleared habits and own habits', () => {
    expect(countCompleted(null, DEFAULT_SELECTION)).toBe(0);
    const all = row({ pagesRead: 1, photoKey: 'p', weightKg: 70, sportType: 'Laufen', sportMinutes: 5, clearedHabits: ['mobility'] });
    expect(countCompleted(all, DEFAULT_SELECTION)).toBe(5);
    expect(isDone(row({ habitValues: [{ habitId: 'run', value: 5 }] }), 'run')).toBe(true);
  });

  it('ignores habits that did not apply on that day, such as a kept photo', () => {
    expect(countCompleted(row({ photoKey: 'p', pagesRead: 3 }), ['reading', 'run'])).toBe(1);
  });
});

describe('isValidValue', () => {
  it('needs whole numbers for minutes, pieces and steps', () => {
    expect(isValidValue('Minuten', 30)).toBe(true);
    expect(isValidValue('Minuten', 1441)).toBe(false);
    expect(isValidValue('Schritte', 12_000)).toBe(true);
    expect(isValidValue('Stück', 1.5)).toBe(false);
  });

  it('allows 2 decimals for everything else and nothing below or equal to 0', () => {
    expect(isValidValue('km', 5.25)).toBe(true);
    expect(isValidValue('Gläser', 1.255)).toBe(false);
    expect(isValidValue('km', 0)).toBe(false);
    expect(isValidValue('km', 1_000_001)).toBe(false);
  });
});
