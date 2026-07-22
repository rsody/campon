import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { IsDateString, IsEmail, IsOptional, IsString, IsInt, Min, Max } from 'class-validator';
import { Role } from '@campon/shared';
import { ExternalService } from './external.service';
import { Public, Roles } from '../common/decorators';

class WatchDto {
  @IsString() campgroundId: string;
  @IsDateString() fromDate: string;
  @IsDateString() toDate: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() phone?: string;
}

class SyncDto {
  @IsOptional() @IsString() provider?: string;
  @IsOptional() @IsInt() @Min(1) @Max(120) days?: number;
}

/**
 * 외부 예약처(숲나들e 등) — 소비자 읽기(공개) + 운영 동기화(admin).
 * 사용자 경로는 DB 캐시만 읽고, 실예약은 응답의 reserveUrl 딥링크로 위임한다.
 */
@ApiTags('forest')
@Controller('forest')
export class ExternalController {
  constructor(private readonly external: ExternalService) {}

  @Public()
  @Get('campgrounds')
  list(@Query('provider') provider?: string, @Query('region') region?: string) {
    return this.external.listCampgrounds(provider, region);
  }

  @Public()
  @Get('campgrounds/:id')
  detail(@Param('id') id: string) {
    return this.external.getCampground(id);
  }

  /** 날짜별 빈자리 캘린더(정보 기준시각 포함). */
  @Public()
  @Get('campgrounds/:id/calendar')
  calendar(@Param('id') id: string, @Query('from') from?: string, @Query('to') to?: string) {
    return this.external.calendar(id, from, to);
  }

  /** 빈자리 알림 신청(공개). 비로그인도 이메일/전화로 접수. */
  @Public()
  @Post('watch')
  watch(@Body() dto: WatchDto) {
    return this.external.watch(dto);
  }

  /** 운영 배치 동기화(admin/operator). provider→DB 캐시 멱등 적재. */
  @ApiBearerAuth()
  @Roles(Role.ADMIN, Role.OPERATOR)
  @Post('sync')
  sync(@Body() dto: SyncDto) {
    return this.external.sync(dto.provider, dto.days ?? 60);
  }
}
