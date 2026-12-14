import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsEmail, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ArrayMaxSize, ValidateNested } from 'class-validator';
import { LEAD_STATUSES } from '../common/permissions';

const STATUS_VALUES = [...LEAD_STATUSES];

export class LeadFieldsDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  lastName?: string;

  @IsOptional()
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  whatsapp?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  fax?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  company?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  source?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  campaign?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  affiliate?: string | null;
}

export class CreateLeadDto extends LeadFieldsDto {
  @IsOptional()
  @IsUUID()
  ownerId?: string;
}

export class UpdateLeadDto extends LeadFieldsDto {}

export class ChangeStatusDto {
  @IsIn(STATUS_VALUES)
  status: string;
}

export class LeadFilterDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @IsIn(STATUS_VALUES)
  status?: string;

  @IsOptional()
  @IsUUID()
  ownerId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  campaign?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  affiliate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  source?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string;

  @IsOptional()
  @IsDateString()
  createdFrom?: string;

  @IsOptional()
  @IsDateString()
  createdTo?: string;

  @IsOptional()
  @IsIn(['imported'])
  origin?: string;
}

/** Either explicit lead IDs or a filter (applied to every matching lead). */
export class BulkTargetDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10000)
  @IsUUID('all', { each: true })
  leadIds?: string[];

  @IsOptional()
  @ValidateNested()
  @Type(() => LeadFilterDto)
  filter?: LeadFilterDto;
}

export class AssignLeadsDto extends BulkTargetDto {
  @IsUUID()
  ownerId: string;
}

export class BulkStatusDto extends BulkTargetDto {
  @IsIn(STATUS_VALUES)
  status: string;
}

export class TextBodyDto {
  @IsString()
  @MaxLength(5000)
  body: string;
}

export class CreateTaskDto {
  @IsString()
  @MaxLength(255)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsDateString()
  dueAt: string;

  @IsOptional()
  @IsDateString()
  remindAt?: string;
}

export class UpdateTaskDto {
  @IsIn(['open', 'done'])
  status: string;
}

export class ListLeadsQuery extends LeadFilterDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  pageSize?: number = 20;
}

export class CalendarQuery {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
