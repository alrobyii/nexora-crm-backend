import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsEmail, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ArrayMinSize } from 'class-validator';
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

export class AssignLeadsDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  leadIds: string[];

  @IsUUID()
  ownerId: string;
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

export class ListLeadsQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 25;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsIn(STATUS_VALUES)
  status?: string;

  @IsOptional()
  @IsUUID()
  ownerId?: string;

  @IsOptional()
  @IsString()
  campaign?: string;

  @IsOptional()
  @IsString()
  affiliate?: string;
}

export class CalendarQuery {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
