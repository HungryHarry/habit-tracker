import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { isUniqueViolation } from '../common/prisma-errors.js';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ChangePasswordInput, LoginInput, RegisterInput } from './auth.schemas.js';
import type { AuthResult, PublicUser } from './auth.types.js';
import { getDummyHash, hashPassword, verifyPassword } from './password.js';
import { hashToken, TokensService } from './tokens.service.js';

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    avatarKey: user.avatarKey,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokensService,
  ) {}

  /** Registers a user with a single-use invite code. */
  async register(input: RegisterInput): Promise<AuthResult> {
    const passwordHash = await hashPassword(input.password);

    let user: User;
    try {
      user = await this.prisma.$transaction(async (tx) => {
        const invite = await tx.inviteCode.findUnique({ where: { code: input.inviteCode } });
        const now = new Date();
        if (!invite || invite.usedById || (invite.expiresAt && invite.expiresAt < now)) {
          throw new BadRequestException({ code: 'INVALID_INVITE', message: 'Invite code is invalid or already used' });
        }

        await this.assertAvailable(tx, input.username, input.email);

        const created = await tx.user.create({
          data: { username: input.username, email: input.email, passwordHash },
        });

        // Claim the code atomically: fails if someone else used it in the meantime
        const claimed = await tx.inviteCode.updateMany({
          where: { id: invite.id, usedById: null },
          data: { usedById: created.id },
        });
        if (claimed.count !== 1) {
          throw new BadRequestException({ code: 'INVALID_INVITE', message: 'Invite code is invalid or already used' });
        }
        return created;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({ code: 'ALREADY_TAKEN', message: 'Username or email is already taken' });
      }
      throw error;
    }

    return this.issueTokens(user);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    const valid = user
      ? await verifyPassword(user.passwordHash, input.password)
      : await verifyPassword(await getDummyHash(), input.password).then(() => false);
    if (!user || !valid) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Email or password is wrong' });
    }
    return this.issueTokens(user);
  }

  /** Rotates a refresh token. Reuse of a revoked token revokes all sessions of that user. */
  async refresh(refreshToken: string | undefined): Promise<AuthResult> {
    if (!refreshToken) throw this.sessionExpired();

    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(refreshToken) },
      include: { user: true },
    });
    if (!stored) throw this.sessionExpired();

    if (stored.revokedAt) {
      await this.tokens.revokeAllForUser(stored.userId);
      throw this.sessionExpired();
    }
    if (stored.expiresAt < new Date()) throw this.sessionExpired();

    const revoked = await this.prisma.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revoked.count !== 1) throw this.sessionExpired();

    return this.issueTokens(stored.user);
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw this.sessionExpired();
    return toPublicUser(user);
  }

  /**
   * Changes the password and ends every other session: all refresh tokens are
   * revoked, and this device gets a new one.
   */
  async changePassword(userId: string, input: ChangePasswordInput): Promise<AuthResult> {
    const user = await this.requirePassword(userId, input.currentPassword);
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(input.newPassword) },
    });
    await this.tokens.revokeAllForUser(user.id);
    return this.issueTokens(updated);
  }

  /**
   * Deletes the account. Entries, friendships, invite codes created by the
   * user and refresh tokens go with it (cascade). Photos will be removed from
   * object storage here once uploads exist.
   */
  async deleteAccount(userId: string, password: string): Promise<void> {
    const user = await this.requirePassword(userId, password);
    await this.prisma.user.delete({ where: { id: user.id } });
  }

  /** 403 (not 401) on a wrong password, so the client does not treat it as an expired session. */
  private async requirePassword(userId: string, password: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw this.sessionExpired();
    if (!(await verifyPassword(user.passwordHash, password))) {
      throw new ForbiddenException({ code: 'WRONG_PASSWORD', message: 'The password is wrong' });
    }
    return user;
  }

  private async issueTokens(user: User): Promise<AuthResult> {
    const accessToken = await this.tokens.signAccessToken({
      sub: user.id,
      username: user.username,
      role: user.role,
    });
    const refresh = await this.tokens.createRefreshToken(user.id);
    return {
      accessToken,
      refreshToken: refresh.token,
      refreshTokenExpiresAt: refresh.expiresAt,
      user: toPublicUser(user),
    };
  }

  private async assertAvailable(
    tx: Pick<PrismaService, 'user'>,
    username: string,
    email: string,
  ): Promise<void> {
    const existing = await tx.user.findFirst({
      where: { OR: [{ username }, { email }] },
      select: { username: true },
    });
    if (existing) {
      const field = existing.username === username ? 'username' : 'email';
      throw new ConflictException({
        code: field === 'username' ? 'USERNAME_TAKEN' : 'EMAIL_TAKEN',
        message: `This ${field} is already taken`,
      });
    }
  }

  private sessionExpired(): UnauthorizedException {
    return new UnauthorizedException({ code: 'SESSION_EXPIRED', message: 'Please sign in again' });
  }
}
