import { IsEmail, IsIn, IsOptional, IsString, IsUUID, MinLength, MaxLength } from 'class-validator';
import { Role } from '../common/permissions';
import { User } from '../entities/user.entity';

export class CreateUserDto {
  @IsString()
  @MaxLength(255)
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsIn([Role.ADMIN, Role.MANAGER, Role.SALES])
  role: Role;

  @IsOptional()
  @IsUUID()
  parentId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;
}

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(8)
  password?: string;

  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;

  @IsOptional()
  @IsUUID()
  parentId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;
}

export function toUserDto(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    parentId: user.parentId,
    lastLogin: user.lastLogin,
    createdAt: user.createdAt,
  };
}
