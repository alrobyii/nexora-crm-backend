import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Lead } from '../entities/lead.entity';
import { LeadComment } from '../entities/lead-comment.entity';
import { LeadHistory } from '../entities/lead-history.entity';
import { LeadNote } from '../entities/lead-note.entity';
import { LeadTask } from '../entities/lead-task.entity';
import { User } from '../entities/user.entity';
import { UsersModule } from '../users/users.module';
import { TasksController } from '../tasks/tasks.controller';
import { LeadsController } from './leads.controller';
import { LeadsService } from './leads.service';
import { TasksService } from './tasks.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Lead, LeadComment, LeadNote, LeadHistory, LeadTask, User]),
    UsersModule,
  ],
  controllers: [LeadsController, TasksController],
  providers: [LeadsService, TasksService],
  exports: [LeadsService],
})
export class LeadsModule {}
