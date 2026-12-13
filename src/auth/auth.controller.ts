import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsEmail, IsString } from 'class-validator';
import { CurrentUser, Public } from '../common/decorators';
import { ROLE_PERMISSIONS, Role } from '../common/permissions';
import { User } from '../entities/user.entity';
import { toUserDto } from '../users/user.dto';
import { AuthService } from './auth.service';

class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  password: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password);
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return {
      user: toUserDto(user),
      permissions: ROLE_PERMISSIONS[user.role as Role],
    };
  }
}
