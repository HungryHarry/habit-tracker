import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles, RolesGuard } from '../auth/roles.guard.js';
import { InvitesService, type InviteView } from './invites.service.js';

const createInviteSchema = z.object({
  expiresInDays: z.number().int().min(1).max(90).default(14),
});

/** Invite codes can only be created and viewed by admins (F8). */
@Controller('invites')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class InvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createInviteSchema }) body: z.infer<typeof createInviteSchema>,
  ): Promise<InviteView> {
    return this.invites.create(user.id, body.expiresInDays);
  }

  @Get()
  list(): Promise<InviteView[]> {
    return this.invites.list();
  }
}
