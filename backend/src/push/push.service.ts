import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { CLOCK, type Clock } from '../common/clock.js';
import { berlinDay, berlinTime, dayToDate } from '../entries/berlin-day.js';
import { dayNumber } from '../entries/history.js';
import type { PushSubscription } from '../generated/prisma/client.js';
import { builtInHabit, isDone, selectionOn } from '../habits/catalog.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { eveningMessage, friendRequestMessage, wakeupMessage } from './messages.js';
import { PUSH_SENDER, type PushMessage, type PushSender } from './push-sender.js';
import { DEFAULT_PUSH_SETTINGS, REMINDER_HOURS, type PushSettings, type SaveDeviceInput } from './push.schemas.js';

export type DeviceView = {
  /** Key the browser needs to subscribe; null when the server cannot send push messages */
  publicKey: string | null;
  hours: typeof REMINDER_HOURS;
  settings: PushSettings;
};

export type ReminderRun = { sent: number; failed: number };

type Reminder = 'wakeup' | 'evening';

const HOUR_S = 3600;
/** A morning greeting is pointless in the afternoon */
const WAKEUP_TTL_S = 4 * HOUR_S;
const FRIEND_REQUEST_TTL_S = 72 * HOUR_S;
/** More devices than anyone needs; the oldest ones are dropped */
const MAX_DEVICES = 10;

/** Push messages (F18, ADR-17). Settings belong to a device, not to the account. */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PUSH_SENDER) private readonly sender: PushSender,
  ) {}

  async device(userId: string, endpoint: string | null): Promise<DeviceView> {
    const row = endpoint === null ? null : await this.prisma.pushSubscription.findFirst({ where: { endpoint, userId } });
    return this.toView(row ?? DEFAULT_PUSH_SETTINGS);
  }

  /** Creates or updates the device. An address that belonged to another account moves to this one. */
  async saveDevice(userId: string, { subscription, settings }: SaveDeviceInput): Promise<DeviceView> {
    if (this.sender.publicKey === null) {
      throw new ServiceUnavailableException({ code: 'PUSH_DISABLED', message: 'Push messages are not available' });
    }
    const { endpoint, keys } = subscription;
    const previous = await this.prisma.pushSubscription.findUnique({ where: { endpoint } });
    const data = { userId, ...keys, ...settings };
    await this.prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, ...data },
      update: {
        ...data,
        // With a new time the reminder may come again today
        ...(previous?.wakeupHour !== settings.wakeupHour && { wakeupSentOn: null }),
        ...(previous?.eveningHour !== settings.eveningHour && { eveningSentOn: null }),
      },
    });
    if (!previous) await this.dropOldDevices(userId);
    return this.toView(settings);
  }

  /**
   * Sends the reminders set to the current hour. Called once per hour by the
   * cron job; a repeated call in the same hour sends nothing twice.
   */
  async sendReminders(): Promise<ReminderRun> {
    const now = this.clock();
    const { hour, minute } = berlinTime(now);
    const today = dayToDate(berlinDay(now));
    const due = await this.prisma.pushSubscription.findMany({
      where: {
        OR: [
          { wakeup: true, wakeupHour: hour, ...notSentOn('wakeup', today) },
          { evening: true, eveningHour: hour, ...notSentOn('evening', today) },
        ],
      },
    });
    if (due.length === 0) return { sent: 0, failed: 0 };

    const messages = await this.reminderMessages([...new Set(due.map((device) => device.userId))], berlinDay(now));
    const results = await Promise.all(
      due.map(async (device) => {
        // The two time windows do not overlap, so only one reminder can be due
        const kind: Reminder = hour <= REMINDER_HOURS.wakeup.max ? 'wakeup' : 'evening';
        const message = messages.get(device.userId)?.[kind];
        // Claimed before sending: of two parallel calls only one gets it
        const claimed = await this.prisma.pushSubscription.updateMany({
          where: { id: device.id, ...notSentOn(kind, today) },
          data: { [`${kind}SentOn`]: today },
        });
        if (!message || claimed.count !== 1) return null;
        const ttl = kind === 'wakeup' ? WAKEUP_TTL_S : (24 - hour) * HOUR_S - minute * 60;
        return this.send(device, message, ttl);
      }),
    );
    return { sent: results.filter((ok) => ok === true).length, failed: results.filter((ok) => ok === false).length };
  }

  /** Tells the devices of `addresseeId` about a friend request. Never throws, the request itself is already saved. */
  async friendRequest(addresseeId: string, requesterId: string): Promise<void> {
    if (this.sender.publicKey === null) return;
    try {
      const [devices, requester] = await Promise.all([
        this.prisma.pushSubscription.findMany({ where: { userId: addresseeId, friendRequests: true } }),
        this.prisma.user.findUnique({ where: { id: requesterId }, select: { username: true } }),
      ]);
      if (!requester) return;
      const message = friendRequestMessage(requester.username);
      await Promise.all(devices.map((device) => this.send(device, message, FRIEND_REQUEST_TTL_S)));
    } catch (error) {
      this.logger.error('Push for a friend request failed', error instanceof Error ? error.stack : undefined);
    }
  }

  private async send(device: PushSubscription, message: PushMessage, ttlSeconds: number): Promise<boolean> {
    const result = await this.sender.send(device, message, ttlSeconds);
    // App deleted, signed out or permission withdrawn
    if (result === 'gone') await this.prisma.pushSubscription.deleteMany({ where: { id: device.id } });
    return result === 'sent';
  }

  /** Reminders per user; none for people who are done for today. */
  private async reminderMessages(userIds: string[], today: string): Promise<Map<string, Record<Reminder, PushMessage>>> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: {
        id: true,
        username: true,
        createdAt: true,
        trackerResetAt: true,
        habits: { select: { id: true, name: true } },
        habitSelections: true,
        entries: { where: { date: dayToDate(today) }, include: { habitValues: true } },
      },
    });
    return new Map(
      users.flatMap((user) => {
        const selection = selectionOn(user.habitSelections, today);
        const open = selection
          .filter((key) => !isDone(user.entries[0] ?? null, key))
          .flatMap((key) => (builtInHabit(key) ?? user.habits.find((habit) => habit.id === key))?.name ?? []);
        if (open.length === 0) return [];
        const day = dayNumber(berlinDay(user.trackerResetAt ?? user.createdAt), today);
        return [[user.id, { wakeup: wakeupMessage(user.username, day, selection.length), evening: eveningMessage(open) }] as const];
      }),
    );
  }

  private async dropOldDevices(userId: string): Promise<void> {
    const old = await this.prisma.pushSubscription.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      skip: MAX_DEVICES,
      select: { id: true },
    });
    if (old.length > 0) await this.prisma.pushSubscription.deleteMany({ where: { id: { in: old.map(({ id }) => id) } } });
  }

  private toView({ wakeup, wakeupHour, evening, eveningHour, friendRequests }: PushSettings): DeviceView {
    return {
      publicKey: this.sender.publicKey,
      hours: REMINDER_HOURS,
      settings: { wakeup, wakeupHour, evening, eveningHour, friendRequests },
    };
  }
}

function notSentOn(kind: Reminder, today: Date) {
  const column = `${kind}SentOn` as const;
  // `not` alone would leave out rows where nothing was sent yet (NULL)
  return { AND: [{ OR: [{ [column]: null }, { [column]: { not: today } }] }] };
}
