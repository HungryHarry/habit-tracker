import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { getVapidHeaders, sendNotification, WebPushError } from 'web-push';

/** Injection token for sending push messages, so tests can fake it. */
export const PUSH_SENDER = Symbol('PUSH_SENDER');

export type PushTarget = { endpoint: string; p256dh: string; auth: string };

export type PushMessage = {
  title: string;
  body: string;
  /** Path the app opens on tap */
  url: string;
};

/** `gone`: the device does not accept messages any more, its address can be deleted. */
export type PushResult = 'sent' | 'gone' | 'failed';

export interface PushSender {
  /** Public VAPID key the browser needs to subscribe; null when push is not configured. */
  readonly publicKey: string | null;
  /** Never throws. `ttlSeconds`: how long the push service keeps trying while the device is offline. */
  send(target: PushTarget, message: PushMessage, ttlSeconds: number): Promise<PushResult>;
}

export class DisabledPushSender implements PushSender {
  readonly publicKey = null;

  send(): Promise<PushResult> {
    return Promise.resolve('failed');
  }
}

const REQUEST_TIMEOUT_MS = 10_000;

/** Sends encrypted messages directly to the push services of Apple, Google and Mozilla (Web Push, ADR-17). */
export class WebPushSender implements PushSender {
  private readonly logger = new Logger('WebPushSender');

  constructor(private readonly vapid: { subject: string; publicKey: string; privateKey: string }) {
    // Fails at startup instead of with the first message
    getVapidHeaders('https://web.push.apple.com', vapid.subject, vapid.publicKey, vapid.privateKey, 'aes128gcm');
  }

  get publicKey(): string {
    return this.vapid.publicKey;
  }

  async send(target: PushTarget, message: PushMessage, ttlSeconds: number): Promise<PushResult> {
    try {
      await sendNotification(
        { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
        JSON.stringify(message),
        { vapidDetails: this.vapid, TTL: ttlSeconds, urgency: 'high', timeout: REQUEST_TIMEOUT_MS },
      );
      return 'sent';
    } catch (error) {
      const status = error instanceof WebPushError ? error.statusCode : null;
      if (status === 404 || status === 410) return 'gone';
      // Without the endpoint: whoever knows it could address the device
      this.logger.warn(`Push message not sent (${status ?? 'no answer'})`);
      return 'failed';
    }
  }
}

const REQUIRED = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'];

export function createPushSender(config: ConfigService): PushSender {
  const missing = REQUIRED.filter((name) => !config.get<string>(name));
  if (missing.length > 0) {
    new Logger('PushModule').warn(`Push messages disabled, missing: ${missing.join(', ')}`);
    return new DisabledPushSender();
  }
  try {
    return new WebPushSender({
      subject: config.getOrThrow('VAPID_SUBJECT'),
      publicKey: config.getOrThrow('VAPID_PUBLIC_KEY'),
      privateKey: config.getOrThrow('VAPID_PRIVATE_KEY'),
    });
  } catch {
    // A typo in the keys must not take the whole app down
    new Logger('PushModule').error('Push messages disabled, the VAPID keys are not valid');
    return new DisabledPushSender();
  }
}
