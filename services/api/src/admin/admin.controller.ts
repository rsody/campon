import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { Role, ReservationStatus, SettlementStatus, CSStatus, RentalOrderStatus, AssetStatus } from '@campon/shared';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';
import { Roles } from '../common/decorators';

class CreateUserDto {
  @IsEmail() email: string;
  @IsString() @MinLength(4) password: string;
  @IsIn(['operator', 'cs', 'logistics', 'admin', 'owner']) role: Role;
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() tenantId?: string;
}

/** 어드민 대시보드 + 계정관리. 슈퍼관리자/운영자 권한. */
@ApiTags('admin')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.OPERATOR)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
  ) {}

  /** 오늘 할 일 대시보드(운영어드민 §5.1) — 상태별 집계. */
  @Get('dashboard')
  async dashboard() {
    const [newLeads, securing, awaitingPay, todayDispatch, openCs, settlementDue, assetWarn] = await Promise.all([
      this.prisma.lead.count({ where: { status: '신규' } }),
      this.prisma.reservation.count({ where: { status: ReservationStatus.SECURING } }),
      this.prisma.reservation.count({ where: { status: ReservationStatus.CONFIRMED } }),
      this.prisma.rentalOrder.count({ where: { status: RentalOrderStatus.ASSIGNED } }),
      this.prisma.cSTicket.count({ where: { status: { not: CSStatus.RESOLVED } } }),
      this.prisma.settlement.count({ where: { status: SettlementStatus.AWAITING_APPROVAL } }),
      this.prisma.rentalAsset.count({ where: { status: { in: [AssetStatus.REPAIR, AssetStatus.RETURNING] } } }),
    ]);
    return { newLeads, securing, awaitingPay, todayDispatch, openCs, settlementDue, assetWarn };
  }

  @Roles(Role.ADMIN)
  @Get('users')
  listUsers() {
    return this.users.list();
  }

  @Roles(Role.ADMIN)
  @Post('users')
  createUser(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }
}
