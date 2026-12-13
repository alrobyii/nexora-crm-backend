import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { Permission } from '../common/permissions';
import { CalendarQuery, UpdateTaskDto } from '../leads/lead.dto';
import { User } from '../entities/user.entity';
import { TasksService } from '../leads/tasks.service';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  @RequirePermissions(Permission.TASKS_MANAGE)
  list(@CurrentUser() user: User, @Query() query: CalendarQuery) {
    return this.tasks.listMine(user, query);
  }

  @Get('reminders')
  @RequirePermissions(Permission.TASKS_MANAGE)
  reminders(@CurrentUser() user: User) {
    return this.tasks.dueReminders(user);
  }

  @Patch(':id')
  @RequirePermissions(Permission.TASKS_MANAGE)
  update(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTaskDto) {
    return this.tasks.update(user, id, dto);
  }
}
