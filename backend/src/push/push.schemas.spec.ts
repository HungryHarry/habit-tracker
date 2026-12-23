import { DEFAULT_PUSH_SETTINGS, isPushEndpoint, pushSettingsSchema, saveDeviceSchema } from './push.schemas.js';

describe('isPushEndpoint', () => {
  it('accepts the push services of the browsers', () => {
    expect(isPushEndpoint('https://web.push.apple.com/abc')).toBe(true);
    expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc')).toBe(true);
  });

  it.each([
    'http://web.push.apple.com/abc',
    'https://web.push.apple.com:8443/abc',
    'https://user@web.push.apple.com/abc',
    'https://evilpush.apple.com/abc',
    'https://push.apple.com.evil.example/abc',
    'https://localhost/abc',
    'https://169.254.169.254/latest',
    'not a url',
  ])('rejects %s', (url) => {
    expect(isPushEndpoint(url)).toBe(false);
  });
});

describe('pushSettingsSchema', () => {
  it('accepts only full hours inside the time windows', () => {
    const ok = (change: object) => pushSettingsSchema.safeParse({ ...DEFAULT_PUSH_SETTINGS, ...change }).success;
    expect(ok({})).toBe(true);
    expect(ok({ wakeupHour: 5, eveningHour: 23 })).toBe(true);
    for (const change of [{ wakeupHour: 4 }, { wakeupHour: 12 }, { wakeupHour: 7.5 }, { eveningHour: 16 }, { eveningHour: 24 }]) {
      expect(ok(change)).toBe(false);
    }
  });
});

describe('saveDeviceSchema', () => {
  it('needs keys of the right length', () => {
    const parse = (p256dh: string, auth: string) =>
      saveDeviceSchema.safeParse({
        subscription: { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh, auth } },
        settings: DEFAULT_PUSH_SETTINGS,
      }).success;
    const text = (bytes: number) => Buffer.alloc(bytes, 4).toString('base64url');
    expect(parse(text(65), text(16))).toBe(true);
    expect(parse(text(64), text(16))).toBe(false);
    expect(parse(text(65), text(15))).toBe(false);
    expect(parse('ä', text(16))).toBe(false);
  });
});
