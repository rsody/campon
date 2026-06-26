import { Body, Controller, Get, Param, Post, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, IsInt, Min } from 'class-validator';
import { ReservationsService } from './reservations.service';
import { CurrentUser, AuthPrincipal } from '../common/decorators';
import { IdempotencyInterceptor } from '../common/idempotency.interceptor';

class CreateReservationDto {
  @IsOptional() @IsString() campgroundId?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsDateString() checkIn: string;
  @IsDateString() checkOut: string;
  @IsOptional() @IsString() setCode?: string;
  @IsOptional() @IsInt() @Min(0) optionKrw?: number;
  @IsOptional() @IsString() influencerCode?: string;
}

@ApiTags('reservations')
@ApiBearerAuth()
@Controller()
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  /** 소비자 예약 생성(멱등). 신규 상태로 접수 → 운영자 후보/확정 워크플로우로 진행. */
  @Post('reservations')
  @UseInterceptors(IdempotencyInterceptor)
  create(@CurrentUser() user: AuthPrincipal, @Body() dto: CreateReservationDto) {
    return this.reservations.create({ memberId: user.sub, ...dto });
  }

  @Get('me/reservations')
  mine(@CurrentUser() user: AuthPrincipal) {
    return this.reservations.listForMember(user.sub);
  }

  @Get('reservations/:id')
  get(@Param('id') id: string) {
    return this.reservations.get(id);
  }
}
