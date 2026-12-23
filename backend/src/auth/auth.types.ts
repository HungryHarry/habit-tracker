import type { Role } from '../generated/prisma/client.js';

/** Payload of the access token (JWT). */
export type AccessTokenPayload = {
  sub: string;
  username: string;
  role: Role;
};

/** The authenticated user attached to the request by JwtAuthGuard. */
export type AuthUser = {
  id: string;
  username: string;
  role: Role;
};

export type PublicUser = {
  id: string;
  username: string;
  email: string;
  role: Role;
  /** Short-lived signed link to the profile picture */
  avatarUrl: string | null;
  darkMode: boolean;
};

export type AuthResult = {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
  user: PublicUser;
};
