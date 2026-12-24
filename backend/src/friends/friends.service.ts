import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CLOCK, type Clock } from '../common/clock.js';
import { berlinDay, dayToDate } from '../entries/berlin-day.js';
import { toEntryValues, type EntryValues } from '../entries/entries.service.js';
import { TASK_COUNT } from '../entries/history.js';
import type { Friendship } from '../generated/prisma/client.js';
import { countCompleted, selectionOn, type DayHabit } from '../habits/catalog.js';
import { HabitsService } from '../habits/habits.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PushService } from '../push/push.service.js';
import { signedUrlOrNull } from '../storage/photo-keys.js';
import { PHOTO_STORAGE, type PhotoStorage } from '../storage/photo-storage.js';

/** How the signed-in user relates to another user. */
export type Relation = 'none' | 'requested' | 'incoming' | 'friend';

export type SearchResult = {
  username: string;
  avatarUrl: string | null;
  relation: Relation;
};

export type SearchResponse = {
  exact: SearchResult | null;
  similar: SearchResult[];
};

export type FriendView = {
  username: string;
  avatarUrl: string | null;
  completedCount: number;
  done: boolean;
};

/** What a friend did today, with values but without any link to the daily photo. */
export type FriendDay = FriendView & {
  /** Today in Europe/Berlin, `YYYY-MM-DD` */
  date: string;
  habits: DayHabit[];
  entry: EntryValues;
};

export type IncomingRequest = {
  id: string;
  username: string;
  avatarUrl: string | null;
};

export type FriendsOverview = {
  friends: FriendView[];
  incoming: IncomingRequest[];
};

const SIMILAR_LIMIT = 20;

/** Relation from `me`'s point of view, given the rows between both users. */
export function relationFrom(me: string, rows: Pick<Friendship, 'requesterId' | 'status'>[]): Relation {
  if (rows.some((row) => row.status === 'ACCEPTED')) return 'friend';
  // A declined request still looks pending to its sender, so declining stays private
  if (rows.some((row) => row.requesterId === me && row.status !== 'ACCEPTED')) return 'requested';
  if (rows.some((row) => row.requesterId !== me && row.status === 'PENDING')) return 'incoming';
  return 'none';
}

/** Exact match first, then names starting with the term, then the rest alphabetically. */
export function rankUsernames(term: string, usernames: string[]): { exact: string | null; similar: string[] } {
  const matches = usernames.filter((name) => name.includes(term));
  const similar = matches
    .filter((name) => name !== term)
    .sort((a, b) => Number(b.startsWith(term)) - Number(a.startsWith(term)) || a.localeCompare(b))
    .slice(0, SIMILAR_LIMIT);
  return { exact: matches.includes(term) ? term : null, similar };
}

@Injectable()
export class FriendsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PHOTO_STORAGE) private readonly storage: PhotoStorage,
    private readonly push: PushService,
    private readonly habits: HabitsService,
  ) {}

  private avatarUrl(key: string | null): Promise<string | null> {
    return signedUrlOrNull(this.storage, key);
  }

  /** Finds users by name. Never returns email addresses. */
  async search(meId: string, term: string): Promise<SearchResponse> {
    const users = await this.prisma.user.findMany({
      where: { username: { contains: term }, id: { not: meId } },
      select: { id: true, username: true, avatarKey: true },
      take: 100,
    });
    const ranked = rankUsernames(
      term,
      users.map((user) => user.username),
    );
    const shown = users.filter((user) => user.username === ranked.exact || ranked.similar.includes(user.username));

    const rows = await this.prisma.friendship.findMany({
      where: {
        OR: [
          { requesterId: meId, addresseeId: { in: shown.map((u) => u.id) } },
          { addresseeId: meId, requesterId: { in: shown.map((u) => u.id) } },
        ],
      },
    });

    const toResult = async (username: string): Promise<SearchResult> => {
      const user = shown.find((u) => u.username === username)!;
      const pair = rows.filter((row) => row.requesterId === user.id || row.addresseeId === user.id);
      return { username: user.username, avatarUrl: await this.avatarUrl(user.avatarKey), relation: relationFrom(meId, pair) };
    };

    return {
      exact: ranked.exact ? await toResult(ranked.exact) : null,
      similar: await Promise.all(ranked.similar.map(toResult)),
    };
  }

  /** Sends a friend request. If the other person already asked, this accepts it. */
  async request(meId: string, username: string): Promise<{ relation: Relation }> {
    const other = await this.prisma.user.findUnique({ where: { username }, select: { id: true } });
    if (!other) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found' });
    if (other.id === meId) throw new BadRequestException({ code: 'SELF_REQUEST', message: 'You cannot add yourself' });

    const mine = await this.prisma.friendship.findUnique({
      where: { requesterId_addresseeId: { requesterId: meId, addresseeId: other.id } },
    });
    const theirs = await this.prisma.friendship.findUnique({
      where: { requesterId_addresseeId: { requesterId: other.id, addresseeId: meId } },
    });

    if (mine?.status === 'ACCEPTED' || theirs?.status === 'ACCEPTED') {
      throw new ConflictException({ code: 'ALREADY_FRIENDS', message: 'You are already friends' });
    }
    if (theirs?.status === 'PENDING') {
      await this.prisma.friendship.update({ where: { id: theirs.id }, data: { status: 'ACCEPTED' } });
      return { relation: 'friend' };
    }
    if (mine) {
      // Pending stays pending; a declined request is quietly sent again
      if (mine.status === 'DECLINED') {
        await this.prisma.friendship.update({ where: { id: mine.id }, data: { status: 'PENDING' } });
        void this.push.friendRequest(other.id, meId);
      }
      return { relation: 'requested' };
    }

    await this.prisma.$transaction([
      // An old request of theirs that I declined is replaced by mine
      this.prisma.friendship.deleteMany({ where: { requesterId: other.id, addresseeId: meId } }),
      this.prisma.friendship.create({ data: { requesterId: meId, addresseeId: other.id } }),
    ]);
    // Not awaited: the answer does not depend on the push service
    void this.push.friendRequest(other.id, meId);
    return { relation: 'requested' };
  }

  async respond(meId: string, requestId: string, accept: boolean): Promise<void> {
    const updated = await this.prisma.friendship.updateMany({
      where: { id: requestId, addresseeId: meId, status: 'PENDING' },
      data: { status: accept ? 'ACCEPTED' : 'DECLINED' },
    });
    if (updated.count !== 1) {
      throw new NotFoundException({ code: 'REQUEST_NOT_FOUND', message: 'Request not found' });
    }
  }

  /** The friend with this name. Open or declined requests are not friendships and must not be detectable here. */
  private async findFriend(meId: string, username: string) {
    const user = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      select: { id: true, username: true, avatarKey: true },
    });
    const pair = user && {
      OR: [
        { requesterId: meId, addresseeId: user.id },
        { requesterId: user.id, addresseeId: meId },
      ],
    };
    if (!pair || !(await this.prisma.friendship.findFirst({ where: { ...pair, status: 'ACCEPTED' }, select: { id: true } }))) {
      throw new NotFoundException({ code: 'NOT_FRIENDS', message: 'You are not friends' });
    }
    return { user, pair };
  }

  /** Ends a friendship for both sides. Afterwards either person can send a new request. */
  async remove(meId: string, username: string): Promise<void> {
    const { pair } = await this.findFriend(meId, username);
    // Both directions, so no leftover request survives when both people asked at the same time
    await this.prisma.friendship.deleteMany({ where: pair });
  }

  /** A friend's habits and values of today (F21). The daily photo is only reported as done, never linked. */
  async today(meId: string, username: string): Promise<FriendDay> {
    const { user } = await this.findFriend(meId, username);
    const date = berlinDay(this.clock());
    const [entry, selections, avatarUrl] = await Promise.all([
      this.prisma.dailyEntry.findUnique({
        where: { userId_date: { userId: user.id, date: dayToDate(date) } },
        include: { habitValues: true },
      }),
      this.prisma.habitSelection.findMany({ where: { userId: user.id } }),
      this.avatarUrl(user.avatarKey),
    ]);
    const selection = selectionOn(selections, date);
    const completedCount = countCompleted(entry, selection);
    const values = toEntryValues(entry);
    return {
      username: user.username,
      avatarUrl,
      completedCount,
      done: completedCount === TASK_COUNT,
      date,
      habits: await this.habits.ofDay(user.id, selection, entry),
      // A photo outlives deselecting its habit (ADR-15), but friends only see the current habits
      entry: { ...values, hasPhoto: values.hasPhoto && selection.includes('photo') },
    };
  }

  /** Friends with today's count only (no values, no photos) and open requests to me. */
  async overview(meId: string): Promise<FriendsOverview> {
    const rows = await this.prisma.friendship.findMany({
      where: { OR: [{ requesterId: meId }, { addresseeId: meId }], status: { in: ['ACCEPTED', 'PENDING'] } },
      include: {
        requester: { select: { id: true, username: true, avatarKey: true } },
        addressee: { select: { id: true, username: true, avatarKey: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    const friendUsers = rows
      .filter((row) => row.status === 'ACCEPTED')
      .map((row) => (row.requesterId === meId ? row.addressee : row.requester));

    const today = berlinDay(this.clock());
    const friendIds = { in: friendUsers.map((u) => u.id) };
    const [entries, selections] = await Promise.all([
      this.prisma.dailyEntry.findMany({ where: { userId: friendIds, date: dayToDate(today) }, include: { habitValues: true } }),
      this.prisma.habitSelection.findMany({ where: { userId: friendIds } }),
    ]);

    const friends = (
      await Promise.all(
        friendUsers.map(async (user) => {
          const completedCount = countCompleted(
            entries.find((e) => e.userId === user.id) ?? null,
            selectionOn(selections.filter((s) => s.userId === user.id), today),
          );
          return {
            username: user.username,
            avatarUrl: await this.avatarUrl(user.avatarKey),
            completedCount,
            done: completedCount === TASK_COUNT,
          };
        }),
      )
    ).sort((a, b) => b.completedCount - a.completedCount || a.username.localeCompare(b.username));

    const incoming = await Promise.all(
      rows
        .filter((row) => row.status === 'PENDING' && row.addresseeId === meId)
        .map(async (row) => ({
          id: row.id,
          username: row.requester.username,
          avatarUrl: await this.avatarUrl(row.requester.avatarKey),
        })),
    );

    return { friends, incoming };
  }
}
