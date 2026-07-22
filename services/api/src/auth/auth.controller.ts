import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Equals, IsEmail, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { AuthService } from './auth.service';
import { CurrentUser, Public, AuthPrincipal } from '../common/decorators';

class RegisterDto {
  @IsEmail() email: string;
  // 최소 8자 + 영문/숫자 각 1자 이상(오타 잠금·약한 비밀번호 방지)
  @IsString()
  @MinLength(8, { message: '비밀번호는 8자 이상이어야 합니다' })
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, { message: '비밀번호는 영문과 숫자를 모두 포함해야 합니다' })
  password: string;
  // 연락처는 선택이나 입력 시 한국 휴대폰 형식 검증(더미값 차단)
  @IsOptional()
  @Matches(/^01[0-9]-?\d{3,4}-?\d{4}$/, { message: '연락처 형식이 올바르지 않습니다 (예: 010-1234-5678)' })
  phone?: string;
  // 필수 약관·개인정보 동의(컴플라이언스 게이트). 미동의 시 가입 거부.
  @Equals(true, { message: '이용약관 및 개인정보 수집·이용 동의가 필요합니다' })
  agreedTerms: boolean;
  @Equals(true, { message: '개인정보 수집·이용 동의가 필요합니다' })
  agreedPrivacy: boolean;
}
class LoginDto {
  @IsEmail() email: string;
  @IsString() password: string;
}
class RefreshDto {
  @IsString() refreshToken: string;
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto.email, dto.password, dto.phone);
  }

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password);
  }

  @Public()
  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthPrincipal) {
    return this.auth.me(user);
  }
}
