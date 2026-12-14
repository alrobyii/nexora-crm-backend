import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
  Delete,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { Permission } from '../common/permissions';
import { User } from '../entities/user.entity';
import { TasksService } from './tasks.service';
import { AssignLeadsDto, BulkStatusDto, BulkTargetDto, ChangeStatusDto, CreateLeadDto, CreateTaskDto, ListLeadsQuery, TextBodyDto, UpdateLeadDto } from './lead.dto';
import { LeadsService } from './leads.service';

@Controller('leads')
export class LeadsController {
  constructor(
    private readonly leads: LeadsService,
    private readonly tasks: TasksService,
  ) {}

  @Get()
  @RequirePermissions(Permission.LEADS_VIEW)
  list(@CurrentUser() user: User, @Query() query: ListLeadsQuery) {
    return this.leads.list(user, query);
  }

  // Static routes are declared before ':id' so they are not captured by it.
  @Get('stats')
  @RequirePermissions(Permission.STATS_VIEW)
  stats(@CurrentUser() user: User) {
    return this.leads.stats(user);
  }

  @Get('export')
  @RequirePermissions(Permission.LEADS_EXPORT)
  exportLeads(@CurrentUser() user: User, @Query('format') format?: string) {
    if (format !== undefined && format !== 'csv' && format !== 'xlsx') {
      throw new BadRequestException('format must be csv or xlsx');
    }
    return this.leads.exportLeads(user, format === 'csv' ? 'csv' : 'xlsx');
  }

  @Post('import')
  @RequirePermissions(Permission.LEADS_IMPORT)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  importLeads(@CurrentUser() user: User, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Upload a CSV or Excel file in the "file" field');
    if (!/\.(csv|xlsx|xls)$/i.test(file.originalname)) {
      throw new BadRequestException('Only .csv, .xlsx and .xls files are supported');
    }
    return this.leads.importLeads(user, file.buffer);
  }

  @Post('assign')
  @RequirePermissions(Permission.LEADS_ASSIGN)
  assign(@CurrentUser() user: User, @Body() dto: AssignLeadsDto) {
    return this.leads.assign(user, dto);
  }

  @Post('bulk/status')
  @RequirePermissions(Permission.LEADS_STATUS)
  bulkStatus(@CurrentUser() user: User, @Body() dto: BulkStatusDto) {
    return this.leads.bulkStatus(user, dto);
  }

  @Post('bulk/delete')
  @RequirePermissions(Permission.LEADS_DELETE)
  bulkDelete(@CurrentUser() user: User, @Body() dto: BulkTargetDto) {
    return this.leads.bulkDelete(user, dto);
  }

  @Post()
  @RequirePermissions(Permission.LEADS_CREATE)
  create(@CurrentUser() user: User, @Body() dto: CreateLeadDto) {
    return this.leads.create(user, dto);
  }

  @Get(':id')
  @RequirePermissions(Permission.LEADS_VIEW)
  detail(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.leads.detail(user, id);
  }

  @Patch(':id')
  @RequirePermissions(Permission.LEADS_EDIT)
  update(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLeadDto) {
    return this.leads.update(user, id, dto);
  }

  @Patch(':id/status')
  @RequirePermissions(Permission.LEADS_STATUS)
  status(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ChangeStatusDto) {
    return this.leads.changeStatus(user, id, dto.status);
  }

  @Post(':id/comments')
  @RequirePermissions(Permission.LEADS_COMMENT)
  comment(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: TextBodyDto) {
    return this.leads.addComment(user, id, dto.body);
  }

  @Post(':id/notes')
  @RequirePermissions(Permission.LEADS_NOTE)
  note(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: TextBodyDto) {
    return this.leads.addNote(user, id, dto.body);
  }

  @Post(':id/tasks')
  @RequirePermissions(Permission.TASKS_MANAGE)
  task(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateTaskDto) {
    return this.tasks.create(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.LEADS_DELETE)
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.leads.remove(user, id);
  }
}
