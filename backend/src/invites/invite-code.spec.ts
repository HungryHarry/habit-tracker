import { generateInviteCode } from './invite-code.js';

describe('generateInviteCode', () => {
  it('creates codes like XXXX-XXXX without ambiguous characters', () => {
    for (let i = 0; i < 200; i++) {
      expect(generateInviteCode()).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
    }
  });

  it('creates different codes', () => {
    const codes = new Set(Array.from({ length: 100 }, generateInviteCode));
    expect(codes.size).toBe(100);
  });
});
