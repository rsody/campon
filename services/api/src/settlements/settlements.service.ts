import { Injectable, NotFoundException } from '@nestjs/common';
import {
  SettlementStatus,
  SETTLEMENT_TRANSITIONS,
  ReservationStatus,
} from '@campon/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { assertTransition } from '../common/transition';

/** 정산(운영어드민 §5.6, BM §6.4). 승인=슈퍼관리자 HITL 게이트. */
@Injectable()
export class SettlementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * 기간 내 결제완료/진행/완료 예약을 캠핑장별로 집계한다.
   * gross=거래액 합, commission=gross×수수료율(캠폰 수취), payout=gross-commission(캠핑장 지급).
   * 잔액 정합: commission + payout == gross (시뮬 무결성 체크 ④).
   */
  async aggregateForPeriod(periodStart: Date, periodEnd: Date) {
    const reservations = await this.prisma.reservation.findMany({
      where: {
        status: { in: [ReservationStatus.PAID, ReservationStatus.IN_PROGRESS, ReservationStatus.COMPLETED] },
        checkIn: { gte: periodStart, lte: periodEnd },
        campgroundId: { not: null },
        settlementLines: { none: {} }, // 이미 정산된 예약 제외(멱등)
      },
      include: { campground: true },
    });

    const byCampground = new Map<string, typeof reservations>();
    for (const r of reservations) {
      const list = byCampground.get(r.campgroundId!) ?? [];
      list.push(r);
      byCampground.set(r.campgroundId!, list);
    }

    const created: any[] = [];
    for (const [campgroundId, list] of byCampground) {
      const cg = list[0].campground!;
      const gross = list.reduce((s, r) => s + r.totalKrw, 0);
      const commission = Math.round(gross * (cg.commissionRate ?? 0.12));
      const payout = gross - commission;
      const settlement = await this.prisma.settlement.create({
        data: {
          type: 'CAMPGROUND',
          ownerId: cg.ownerId,
          counterparty: cg.name,
          periodStart,
          periodEnd,
          status: SettlementStatus.AGGREGATED,
          grossKrw: gross,
          commissionKrw: commission,
          payoutKrw: payout,
          lines: {
            create: list.map((r) => ({ reservationId: r.id, label: `예약 ${r.id}`, amountKrw: r.totalKrw })),
          },
        },
      });
      created.push(settlement);
    }
    return created;
  }

  private async transition(id: string, to: SettlementStatus, data: any = {}) {
    const s = await this.prisma.settlement.findUnique({ where: { id } });
    if (!s) throw new NotFoundException('정산 건 없음');
    assertTransition(SETTLEMENT_TRANSITIONS, s.status as SettlementStatus, to, '정산');
    return this.prisma.settlement.update({ where: { id }, data: { status: to, ...data } });
  }

  review(id: string) {
    return this.transition(id, SettlementStatus.REVIEWING);
  }
  submitForApproval(id: string) {
    return this.transition(id, SettlementStatus.AWAITING_APPROVAL);
  }

  /** 슈퍼관리자 승인 → 지급완료. */
  async approve(id: string, approverId: string) {
    const s = await this.transition(id, SettlementStatus.PAID, { approvedById: approverId, approvedAt: new Date(), paidAt: new Date() });
    await this.audit.log({ actorType: 'user', actorId: approverId, action: 'settlement.approve', entity: 'Settlement', entityId: id, after: { payoutKrw: s.payoutKrw } });
    return s;
  }

  list(ownerId?: string) {
    return this.prisma.settlement.findMany({
      where: ownerId ? { ownerId } : undefined,
      include: { lines: true, owner: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
