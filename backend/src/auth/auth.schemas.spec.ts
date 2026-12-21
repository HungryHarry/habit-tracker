import { loginSchema, registerSchema } from './auth.schemas.js';

const valid = { inviteCode: 'abcd-efgh', username: 'Kai_90', email: ' Kai@Example.com ', password: 'secret123' };

describe('registerSchema', () => {
  it('normalizes invite code, username and email', () => {
    expect(registerSchema.parse(valid)).toEqual({
      inviteCode: 'ABCD-EFGH',
      username: 'kai_90',
      email: 'kai@example.com',
      password: 'secret123',
    });
  });

  it.each(['abc', 'a'.repeat(21), 'with space', 'umlaut-ä', 'dash-name'])('rejects username "%s"', (username) => {
    expect(registerSchema.safeParse({ ...valid, username }).success).toBe(false);
  });

  it.each(['abcd', 'a'.repeat(20), 'kai.still', 'kai_90'])('accepts username "%s"', (username) => {
    expect(registerSchema.safeParse({ ...valid, username }).success).toBe(true);
  });

  it('rejects short passwords and invalid emails', () => {
    expect(registerSchema.safeParse({ ...valid, password: 'short' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, email: 'no-email' }).success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('requires email and password', () => {
    expect(loginSchema.safeParse({ email: 'kai@example.com' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'kai@example.com', password: 'x' }).success).toBe(true);
  });
});
