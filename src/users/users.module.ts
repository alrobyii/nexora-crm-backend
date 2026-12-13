import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Lead } from '../entities/lead.entity';
import { LeadTask } from '../entities/lead-task.entity';
import { User } from '../entities/user.entity';
import { HierarchyService } from './hierarchy.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, Lead, LeadTask])],
  controllers: [UsersController],
  providers: [UsersService, HierarchyService],
  exports: [HierarchyService, TypeOrmModule],
})
export class UsersModule {}
