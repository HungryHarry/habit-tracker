import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { isUniqueViolation } from '../common/prisma-errors.js';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { signedUrlOrNull, userPrefix } from '../storage/photo-keys.js';
import { PHOTO_STORAGE, type PhotoStorage } from '../storage/photo-storage.js';
import type { ChangePasswordInput, LoginInput, RegisterInput, UpdateMeInput } from './auth.schemas.js';
import type { AuthResult, PublicUser } from './auth.types.js';
import { getDummyHash, hashPassword, verifyPassword } from './password.js';
import { hashToken, TokensService } from './tokens.service.js';

export async function toPublicUser(user: User, storage: PhotoStorage): Promise<PublicUser> {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    avatarUrl: await signedUrlOrNull(storage, user.avatarKey),
    darkMode: user.darkMode,
  };
}

/**
 * A refresh token that was rotated less than this long ago may be used once
 * more (lost response, parallel request). Later reuse counts as theft.
 */
export const REFRESH_REUSE_GRACE_MS = 60_000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokensService,
    @Inject(PHOTO_STORAGE) private readonly storage: PhotoStorage,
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

  /**
   * Rotates a refresh token. The used token stays as `revoked`; presenting it
   * again means it was stolen, so all sessions of that user end.
   */
  async refresh(refreshToken: string | undefined): Promise<AuthResult> {
    if (!refreshToken) throw this.sessionExpired();

    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(refreshToken) },
      include: { user: true },
    });
    if (!stored) throw this.sessionExpired();

    if (stored.expiresAt < new Date()) throw this.sessionExpired();

    if (stored.revokedAt) {
      // Rotated moments ago: the client most likely never got the answer
      // (e.g. the server restarted during a deploy) and retries. Give it a
      // new session instead of treating it as theft.
      if (Date.now() - stored.revokedAt.getTime() <= REFRESH_REUSE_GRACE_MS) return this.issueTokens(stored.user);
      // Older reuse: the token was probably stolen, so end every session.
      await this.tokens.deleteAllForUser(stored.userId);
      await this.prisma.pushSubscription.deleteMany({ where: { userId: stored.userId } });
      throw this.sessionExpired();
    }

    // updateMany with revokedAt: null makes the rotation atomic; a parallel
    // request that lost the race still gets its own new session.
    await this.prisma.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return this.issueTokens(stored.user);
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    await this.prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(refreshToken) } });
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw this.sessionExpired();
    return toPublicUser(user, this.storage);
  }

  /** Saves the display settings of the account (F19). */
  async updateMe(userId: string, { darkMode }: UpdateMeInput): Promise<UpdateMeInput> {
    // updateMany: a valid token of a deleted account ends the session instead of failing with a 500
    const { count } = await this.prisma.user.updateMany({ where: { id: userId }, data: { darkMode } });
    if (count === 0) throw this.sessionExpired();
    return { darkMode };
  }

  /**
   * Changes the password and ends every other session: all refresh tokens are
   * revoked, and this device gets a new one. Signed-out devices must not get
   * push messages any more.
   */
  async changePassword(userId: string, input: ChangePasswordInput): Promise<AuthResult> {
    const user = await this.requirePassword(userId, input.currentPassword);
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(input.newPassword) },
    });
    await this.tokens.deleteAllForUser(user.id);
    await this.prisma.pushSubscription.deleteMany({
      where: { userId, ...(input.pushEndpoint && { endpoint: { not: input.pushEndpoint } }) },
    });
    return this.issueTokens(updated);
  }

  /**
   * Deletes the account. Photos are removed first, so a storage error keeps
   * the account instead of leaving orphaned photos. Entries, friendships,
   * invite codes created by the user and refresh tokens go with it (cascade).
   */
  async deleteAccount(userId: string, password: string): Promise<void> {
    const user = await this.requirePassword(userId, password);
    await this.storage.deletePrefix(userPrefix(user.id));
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
      user: await toPublicUser(user, this.storage),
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
