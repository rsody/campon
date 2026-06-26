import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString } from 'class-validator';
import { Role, CSStatus, LeadStatus } from '@campon/shared';
import { Roles, CurrentUser, AuthPrincipal } from '../common/decorators';
import { ReservationsService } from '../reservations/reservations.service';
import { RentalsService } from '../rentals/rentals.service';
import { SettlementsService } from '../settlements/settlements.service';
import { CSService } from '../cs/cs.service';
import { LeadsService } from '../leads/leads.service';
import { OrdersService } from '../orders/orders.service';

class CandidatesDto { @IsArray() candidates: any[]; }
class SelectDto {
  @IsString() campgroundId: string;
  @IsString() siteId: string;
  @IsOptional() @IsString() checkIn?: string;
  @IsOptional() @IsString() checkOut?: string;
}
class CancelDto { @IsString() reason: string; }
class InspectDto { @IsOptional() @IsString() conditionGrade?: string; }
class PeriodDto { @IsString() periodStart: string; @IsString() periodEnd: string; }

/** 운영자 워크플로우(운영어드민 §5.2~5.7). */
@ApiTags('admin-ops')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.OPERATOR, Role.CS, Role.LOGISTICS)
@Controller('admin')
export class AdminOpsController {
  constructor(
    private readonly reservations: ReservationsService,
    private readonly rentals: RentalsService,
    private readonly settlements: SettlementsService,
    private readonly cs: CSService,
    private readonly leads: LeadsService,
    private readonly orders: OrdersService,
  ) {}

  // ── 리드 ────────────────────────────────────────────────
  @Get('leads')
  listLeads(@Query('status') status?: string) { return this.leads.list(status); }

  // ── 예약 목록 ───────────────────────────────────────────
  @Get('reservations')
  listReservations(@Query('status') status?: string) { return this.reservations.listAll(status); }

  // ── 예약 워크플로우 ────────────────────────────────────
  @Roles(Role.ADMIN, Role.OPERATOR)
  @Post('reservations/:id/candidates')
  candidates(@Param('id') id: string, @Body() dto: CandidatesDto) {
    return this.reservations.generateCandidates(id, dto.candidates);
  }
  @Roles(Role.ADMIN, Role.OPERATOR)
  @Post('reservations/:id/send')
  send(@Param('id') id: string) { return this.reservations.sendCandidates(id); }
  @Roles(Role.ADMIN, Role.OPERATOR)
  @Post('reservations/:id/select')
  select(@Param('id') id: string, @Body() dto: SelectDto) { return this.reservations.customerSelect(id, dto); }
  @Roles(Role.ADMIN, Role.OPERATOR)
  @Post('reservations/:id/secure')
  secure(@Param('id') id: string) { return this.reservations.secure(id); }
  @Roles(Role.ADMIN, Role.OPERATOR)
  @Post('reservations/:id/confirm')
  confirm(@Param('id') id: string) { return this.reservations.confirm(id); }
  @Roles(Role.ADMIN, Role.OPERATOR)
  @Post('reservations/:id/start')
  start(@Param('id') id: string) { return this.reservations.start(id); }
  @Roles(Role.ADMIN, Role.OPERATOR)
  @Post('reservations/:id/complete')
  complete(@Param('id') id: string) { return this.reservations.complete(id); }
  @Roles(Role.ADMIN, Role.CS)
  @Post('reservations/:id/cancel')
  cancel(@Param('id') id: string, @Body() dto: CancelDto) { return this.reservations.cancel(id, dto.reason); }

  // ── 자산 / 물류 칸반 ───────────────────────────────────
  @Get('assets')
  assets() { return this.rentals.listAssets(); }
  @Get('logistics')
  logistics() { return this.rentals.listOrders(); }
  @Roles(Role.ADMIN, Role.LOGISTICS)
  @Post('logistics/:orderId/dispatch')
  dispatch(@Param('orderId') orderId: string) { return this.rentals.dispatch(orderId); }
  @Roles(Role.ADMIN, Role.LOGISTICS)
  @Post('logistics/:orderId/in-use')
  inUse(@Param('orderId') orderId: string) { return this.rentals.markInUse(orderId); }
  @Roles(Role.ADMIN, Role.LOGISTICS)
  @Post('logistics/:orderId/return')
  ret(@Param('orderId') orderId: string) { return this.rentals.startReturn(orderId); }
  @Roles(Role.ADMIN, Role.LOGISTICS)
  @Post('logistics/:orderId/inspect')
  inspect(@Param('orderId') orderId: string, @Body() dto: InspectDto) { return this.rentals.inspect(orderId, dto.conditionGrade ?? 'A'); }
  @Roles(Role.ADMIN, Role.LOGISTICS)
  @Post('logistics/:orderId/inspect-done')
  inspectDone(@Param('orderId') orderId: string) { return this.rentals.finishInspection(orderId); }

  // ── 정산 ────────────────────────────────────────────────
  @Get('settlements')
  settlementsList() { return this.settlements.list(); }
  @Roles(Role.ADMIN)
  @Post('settlements/aggregate')
  aggregate(@Body() dto: PeriodDto) { return this.settlements.aggregateForPeriod(new Date(dto.periodStart), new Date(dto.periodEnd)); }
  @Roles(Role.ADMIN)
  @Post('settlements/:id/review')
  review(@Param('id') id: string) { return this.settlements.review(id); }
  @Roles(Role.ADMIN)
  @Post('settlements/:id/submit')
  submit(@Param('id') id: string) { return this.settlements.submitForApproval(id); }
  @Roles(Role.ADMIN) // 슈퍼관리자 HITL 승인
  @Post('settlements/:id/approve')
  approve(@Param('id') id: string, @CurrentUser() user: AuthPrincipal) { return this.settlements.approve(id, user.sub); }

  // ── CS ──────────────────────────────────────────────────
  @Get('cs')
  csList(@Query('status') status?: string) { return this.cs.list(status); }
  @Post('cs')
  csCreate(@Body() body: any) { return this.cs.create(body); }
  @Post('cs/:id/status')
  csStatus(@Param('id') id: string, @Body() body: { status: CSStatus }) { return this.cs.setStatus(id, body.status); }

  // ── 주문 ────────────────────────────────────────────────
  @Get('orders')
  ordersList() { return this.orders.list(); }
}
