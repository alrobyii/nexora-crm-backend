import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { Permission } from '../common/permissions';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { User } from '../entities/user.entity';
import { CreateUserDto, UpdateUserDto } from './user.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePermissions(Permission.USERS_VIEW)
  list(@CurrentUser() actor: User) {
    return this.users.list(actor);
  }

  @Post()
  @RequirePermissions(Permission.USERS_MANAGE)
  create(@CurrentUser() actor: User, @Body() dto: CreateUserDto) {
    return this.users.create(actor, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permission.USERS_MANAGE)
  update(@CurrentUser() actor: User, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.users.update(actor, id, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.USERS_MANAGE)
  remove(@CurrentUser() actor: User, @Param('id') id: string) {
    return this.users.remove(actor, id);
  }
}
