import { NotFoundException } from '@nestjs/common';
import { HabitsService } from '../habits/habits.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { PushService } from '../push/push.service.js';
import type { PhotoStorage } from '../storage/photo-storage.js';
import { FriendsService, rankUsernames, relationFrom } from './friends.service.js';
import { searchQuerySchema } from './friends.schemas.js';

describe('rankUsernames', () => {
  it('puts the exact match on top and similar names below, prefix matches first', () => {
    const result = rankUsernames('nico', ['dominico', 'nicole', 'nico', 'nico_92', 'lena']);
    expect(result.exact).toBe('nico');
    expect(result.similar).toEqual(['nico_92', 'nicole', 'dominico']);
  });

  it('drops names that only matched a LIKE wildcard', () => {
    expect(rankUsernames('a_b', ['axb', 'a_b1'])).toEqual({ exact: null, similar: ['a_b1'] });
  });
});

describe('relationFrom', () => {
  it('derives the relation from both directions', () => {
    expect(relationFrom('me', [])).toBe('none');
    expect(relationFrom('me', [{ requesterId: 'me', status: 'PENDING' }])).toBe('requested');
    expect(relationFrom('me', [{ requesterId: 'other', status: 'PENDING' }])).toBe('incoming');
    expect(relationFrom('me', [{ requesterId: 'other', status: 'ACCEPTED' }])).toBe('friend');
  });

  it('keeps a declined request looking pending to its sender', () => {
    expect(relationFrom('me', [{ requesterId: 'me', status: 'DECLINED' }])).toBe('requested');
    expect(relationFrom('me', [{ requesterId: 'other', status: 'DECLINED' }])).toBe('none');
  });
});

describe('FriendsService.remove', () => {
  function setup(friendship: { id: string } | null) {
    const deleteMany = vi.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      user: { findUnique: vi.fn().mockResolvedValue({ id: 'other' }) },
      friendship: { findFirst: vi.fn().mockResolvedValue(friendship), deleteMany },
    } as unknown as PrismaService;
    return { deleteMany, service: new FriendsService(prisma, () => new Date(), {} as PhotoStorage, {} as PushService, {} as HabitsService) };
  }

  it('deletes the rows in both directions', async () => {
    const { service, deleteMany } = setup({ id: 'f1' });
    await service.remove('me', 'nico');
    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { requesterId: 'me', addresseeId: 'other' },
          { requesterId: 'other', addresseeId: 'me' },
        ],
      },
    });
  });

  it('deletes nothing when there is no accepted friendship', async () => {
    const { service, deleteMany } = setup(null);
    await expect(service.remove('me', 'nico')).rejects.toThrow(NotFoundException);
    expect(deleteMany).not.toHaveBeenCalled();
  });
});

describe('FriendsService.today', () => {
  const RUN_ID = '3f0a3c1e-6c1b-4a8e-9a53-0d4f3f2a7b11';
  const entry = {
    pagesRead: 25, photoKey: 'users/other/daily/secret.jpg', weightKg: 81.6, sportType: 'Laufen', sportMinutes: 30, mobilityMinutes: null,
    clearedHabits: [], habitValues: [{ habitId: RUN_ID, value: 5 }],
  };

  function setup({ friends = true, selections = [] as unknown[] } = {}) {
    const findEntry = vi.fn().mockResolvedValue(entry);
    const prisma = {
      user: { findUnique: vi.fn().mockResolvedValue({ id: 'other', username: 'tom', avatarKey: null }) },
      friendship: { findFirst: vi.fn().mockResolvedValue(friends ? { id: 'f1' } : null) },
      dailyEntry: { findUnique: findEntry },
      habitSelection: { findMany: vi.fn().mockResolvedValue(selections) },
      habit: { findMany: vi.fn().mockResolvedValue([{ id: RUN_ID, name: 'Joggen', unit: 'km' }]) },
    } as unknown as PrismaService;
    const clock = () => new Date('2026-12-21T12:00:00Z');
    const service = new FriendsService(prisma, clock, {} as PhotoStorage, {} as PushService, new HabitsService(prisma, clock));
    return { service, findEntry };
  }

  it('returns values of today and only reports the photo as done', async () => {
    const day = await setup().service.today('me', 'tom');
    expect(day).toMatchObject({ username: 'tom', date: '2026-12-21', completedCount: 4, done: false });
    expect(day.entry).toEqual({ pagesRead: 25, hasPhoto: true, weightKg: 81.6, sport: { type: 'Laufen', minutes: 30 }, mobilityMinutes: null });
    expect(JSON.stringify(day)).not.toContain('secret.jpg');
  });

  it('shows own habits and nothing about a deselected photo', async () => {
    const habits = ['reading', 'weight', 'sport', 'mobility', RUN_ID];
    const day = await setup({ selections: [{ fromDate: new Date('2026-12-21T00:00:00Z'), habits }] }).service.today('me', 'tom');
    expect(day.habits.at(-1)).toMatchObject({ name: 'Joggen', unit: 'km', own: true, done: true, value: 5 });
    expect(day.entry.hasPhoto).toBe(false);
  });

  it('reads nothing without an accepted friendship', async () => {
    const { service, findEntry } = setup({ friends: false });
    await expect(service.today('me', 'tom')).rejects.toThrow(NotFoundException);
    expect(findEntry).not.toHaveBeenCalled();
  });
});

describe('searchQuerySchema', () => {
  it('needs at least 3 allowed characters', () => {
    expect(searchQuerySchema.safeParse({ q: 'ni' }).success).toBe(false);
    expect(searchQuerySchema.safeParse({ q: 'ni%' }).success).toBe(false);
    expect(searchQuerySchema.parse({ q: ' NiCo ' })).toEqual({ q: 'nico' });
  });
});
