import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { createHabitSchema, selectHabitsSchema, type CreateHabitInput, type SelectHabitsInput } from './habits.schemas.js';
import { HabitsService, type HabitsView } from './habits.service.js';

/** "Five Habits" (F14, F15): own habits and the choice of 5. Every change returns the new list. */
@Controller('habits')
@UseGuards(JwtAuthGuard)
export class HabitsController {
  constructor(private readonly habits: HabitsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<HabitsView> {
    return this.habits.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body({ schema: createHabitSchema }) body: CreateHabitInput): Promise<HabitsView> {
    return this.habits.create(user.id, body);
  }

  /** Applies from today on and deletes the values of deselected habits. */
  @Put('selection')
  select(@CurrentUser() user: AuthUser, @Body({ schema: selectHabitsSchema }) body: SelectHabitsInput): Promise<HabitsView> {
    return this.habits.select(user.id, body.habits);
  }

  @Delete(':id')
  @HttpCode(200)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<HabitsView> {
    return this.habits.remove(user.id, id);
  }
}
