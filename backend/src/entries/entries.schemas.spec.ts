import { updateEntrySchema } from './entries.schemas.js';

const ok = (value: unknown) => updateEntrySchema.safeParse(value).success;

describe('updateEntrySchema', () => {
  it('accepts single fields and null to clear them', () => {
    expect(ok({ pagesRead: 12 })).toBe(true);
    expect(ok({ weightKg: 78.4 })).toBe(true);
    expect(ok({ sport: { type: 'Laufen', minutes: 30 } })).toBe(true);
    expect(ok({ mobilityMinutes: 15, pagesRead: null })).toBe(true);
    expect(ok({ sport: null })).toBe(true);
    expect(ok({ habitValues: { '3f0a3c1e-6c1b-4a8e-9a53-0d4f3f2a7b11': 2.5 } })).toBe(true);
  });

  it('rejects empty updates, unknown fields and out-of-range values', () => {
    expect(ok({})).toBe(false);
    expect(ok({ photoKey: 'x' })).toBe(false);
    expect(ok({ habitValues: {} })).toBe(false);
    expect(ok({ habitValues: { reading: 5 } })).toBe(false);
    expect(ok({ pagesRead: 0 })).toBe(false);
    expect(ok({ pagesRead: 2.5 })).toBe(false);
    expect(ok({ weightKg: 78.456 })).toBe(false);
    expect(ok({ weightKg: 10 })).toBe(false);
    expect(ok({ sport: { type: ' ', minutes: 30 } })).toBe(false);
    expect(ok({ sport: { type: 'Laufen' } })).toBe(false);
    expect(ok({ mobilityMinutes: 1441 })).toBe(false);
  });
});
