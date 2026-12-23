import { createHabitSchema, selectHabitsSchema } from './habits.schemas.js';

describe('createHabitSchema', () => {
  it('trims name and unit and needs both', () => {
    expect(createHabitSchema.parse({ name: ' Laufen ', unit: ' km ' })).toEqual({ name: 'Laufen', unit: 'km' });
    expect(createHabitSchema.safeParse({ name: ' ', unit: 'km' }).success).toBe(false);
    expect(createHabitSchema.safeParse({ name: 'Laufen', unit: '' }).success).toBe(false);
    expect(createHabitSchema.safeParse({ name: 'x'.repeat(41), unit: 'km' }).success).toBe(false);
  });
});

describe('selectHabitsSchema', () => {
  it('needs exactly 5 different habits', () => {
    const ok = (habits: string[]) => selectHabitsSchema.safeParse({ habits }).success;
    expect(ok(['a', 'b', 'c', 'd', 'e'])).toBe(true);
    expect(ok(['a', 'b', 'c', 'd'])).toBe(false);
    expect(ok(['a', 'b', 'c', 'd', 'e', 'f'])).toBe(false);
    expect(ok(['a', 'b', 'c', 'd', 'd'])).toBe(false);
  });
});
