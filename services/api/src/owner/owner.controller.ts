import { Body, Controller, Get, Param, Post, Query, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsString } from 'class-validator';
import { Role } from '@campon/shared';
import { Roles, CurrentUser, AuthPrincipal } from '../common/decorators';
import { OwnerService } from './owner.service';
import { addDays } from '../common/dates';

class SetSlotsDto {
  @IsString() siteId: string;
  @IsArray() dates: string[];
  @IsBoolean() open: boolean;
}

/** 파트너(캠핑장 운영자) 콘솔 API. 테넌트 격리. */
@ApiTags('owner')
@ApiBearerAuth()
@Roles(Role.OWNER)
@Controller('owner')
export class OwnerController {
  constructor(private readonly owner: OwnerService) {}

  private tenant(user: AuthPrincipal) {
    if (!user.tenantId) throw new BadRequestException('테넌트가 지정되지 않은 계정');
    return user.tenantId;
  }

  @Get('campgrounds')
  campgrounds(@CurrentUser() user: AuthPrincipal) {
    return this.owner.myCampgrounds(this.tenant(user));
  }

  @Get('inventory')
  inventory(
    @CurrentUser() user: AuthPrincipal,
    @Query('siteId') siteId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const start = from ? new Date(from) : new Date();
    const end = to ? new Date(to) : addDays(start, 30);
    return this.owner.inventory(this.tenant(user), siteId, start, end);
  }

  @Post('inventory')
  setSlots(@CurrentUser() user: AuthPrincipal, @Body() dto: SetSlotsDto) {
    return this.owner.setSlots(this.tenant(user), dto.siteId, dto.dates, dto.open);
  }

  @Get('reservations')
  reservations(@CurrentUser() user: AuthPrincipal) {
    return this.owner.reservations(this.tenant(user));
  }

  @Get('settlements')
  settlements(@CurrentUser() user: AuthPrincipal) {
    return this.owner.settlements(this.tenant(user));
  }
}
