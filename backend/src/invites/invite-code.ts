import { randomInt } from 'node:crypto';

// No 0/O, 1/I/L to avoid typos when codes are shared by message
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Generates a code like K7Q2-M9XP. */
export function generateInviteCode(): string {
  const part = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  return `${part()}-${part()}`;
}
