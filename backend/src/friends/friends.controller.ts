import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { friendRequestSchema, searchQuerySchema, type FriendRequestInput, type SearchQuery } from './friends.schemas.js';
import { FriendsService, type FriendDay, type FriendsOverview, type Relation, type SearchResponse } from './friends.service.js';

@Controller()
@UseGuards(JwtAuthGuard)
export class FriendsController {
  constructor(private readonly friends: FriendsService) {}

  /** Username search (F6): exact match first, then similar names. */
  @Get('users/search')
  search(@CurrentUser() user: AuthUser, @Query({ schema: searchQuerySchema }) query: SearchQuery): Promise<SearchResponse> {
    return this.friends.search(user.id, query.q);
  }

  /** Friends with today's progress and open requests (F7). */
  @Get('friends')
  overview(@CurrentUser() user: AuthUser): Promise<FriendsOverview> {
    return this.friends.overview(user.id);
  }

  /** What a friend did today: habits and values, no photo (F21). */
  @Get('friends/:username')
  today(@CurrentUser() user: AuthUser, @Param('username') username: string): Promise<FriendDay> {
    return this.friends.today(user.id, username);
  }

  /** Ends a friendship for both sides. */
  @Delete('friends/:username')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('username') username: string): Promise<void> {
    return this.friends.remove(user.id, username);
  }

  @Post('friends/requests')
  request(@CurrentUser() user: AuthUser, @Body({ schema: friendRequestSchema }) body: FriendRequestInput): Promise<{ relation: Relation }> {
    return this.friends.request(user.id, body.username);
  }

  @Post('friends/requests/:id/accept')
  @HttpCode(204)
  accept(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.friends.respond(user.id, id, true);
  }

  @Post('friends/requests/:id/decline')
  @HttpCode(204)
  decline(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.friends.respond(user.id, id, false);
  }
}
