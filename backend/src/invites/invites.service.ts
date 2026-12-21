import { Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { generateInviteCode } from './invite-code.js';

export type InviteStatus = 'open' | 'used' | 'expired';

export type InviteView = {
  code: string;
  status: InviteStatus;
  usedBy: string | null;
  expiresAt: Date | null;
  createdAt: Date;
};

@Injectable()
export class InvitesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createdById: string, expiresInDays: number): Promise<InviteView> {
    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
    // Retry on the (very unlikely) collision of a random code
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const invite = await this.prisma.inviteCode.create({
          data: { code: generateInviteCode(), createdById, expiresAt },
        });
        return { code: invite.code, status: 'open', usedBy: null, expiresAt, createdAt: invite.createdAt };
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
      }
    }
    throw new Error('Could not generate a unique invite code');
  }

  async list(): Promise<InviteView[]> {
    const invites = await this.prisma.inviteCode.findMany({
      orderBy: { createdAt: 'desc' },
      include: { usedBy: { select: { username: true } } },
    });
    const now = new Date();
    return invites.map((invite) => ({
      code: invite.code,
      status: invite.usedById ? 'used' : invite.expiresAt && invite.expiresAt < now ? 'expired' : 'open',
      usedBy: invite.usedBy?.username ?? null,
      expiresAt: invite.expiresAt,
      createdAt: invite.createdAt,
    }));
  }
}
