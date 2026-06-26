import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import {
  AssetStatus,
  ASSET_TRANSITIONS,
  RentalOrderStatus,
  RENTAL_ORDER_TRANSITIONS,
} from '@campon/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { assertTransition } from '../common/transition';

/** 렌탈 자산·물류(운영어드민 §5.4·5.5, ARCH §4.1 자산 상태기계). */
@Injectable()
export class RentalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** 결제완료 시 예약에 렌탈 오더 생성 + 가용 자산 1대 배정(경쟁 안전). */
  async assignForReservation(reservationId: string) {
    const reservation = await this.prisma.reservation.findUnique({ where: { id: reservationId } });
    if (!reservation) throw new NotFoundException('예약 없음');
    if (!reservation.setCode) return null; // 렌탈 미포함 예약
    const existing = await this.prisma.rentalOrder.findUnique({ where: { reservationId } });
    if (existing) return existing;

    return this.prisma.$transaction(
      async (tx) => {
        // 가용 자산 1대 선택 + 즉시 배정(상태 전이로 동시 배정 차단)
        const asset = await tx.rentalAsset.findFirst({
          where: { status: AssetStatus.AVAILABLE },
          orderBy: { totalUses: 'asc' }, // 가동률 균등화
        });
        if (!asset) {
          // 재고 부족: 폴백(운영어드민 §5.4) — 오더만 만들고 자산 미배정, CS 경고 필요
          const order = await tx.rentalOrder.create({
            data: {
              reservationId,
              status: RentalOrderStatus.ASSIGNED,
              returnDueDate: reservation.checkOut,
            },
          });
          return order;
        }
        assertTransition(ASSET_TRANSITIONS, asset.status as AssetStatus, AssetStatus.ASSIGNED, '자산');
        await tx.rentalAsset.update({ where: { id: asset.id }, data: { status: AssetStatus.ASSIGNED } });
        const order = await tx.rentalOrder.create({
          data: {
            reservationId,
            status: RentalOrderStatus.ASSIGNED,
            returnDueDate: reservation.checkOut,
            assets: { create: { assetId: asset.id } },
          },
        });
        await tx.assetEvent.create({ data: { assetId: asset.id, type: '배정', fromStatus: AssetStatus.AVAILABLE, toStatus: AssetStatus.ASSIGNED } });
        return order;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async orderWithAssets(rentalOrderId: string) {
    const o = await this.prisma.rentalOrder.findUnique({
      where: { id: rentalOrderId },
      include: { assets: { include: { asset: true } } },
    });
    if (!o) throw new NotFoundException('렌탈 오더 없음');
    return o;
  }

  private async advanceOrder(rentalOrderId: string, to: RentalOrderStatus, assetTo: AssetStatus | null, eventType: string, extra: any = {}) {
    const o = await this.orderWithAssets(rentalOrderId);
    assertTransition(RENTAL_ORDER_TRANSITIONS, o.status as RentalOrderStatus, to, '렌탈오더');
    await this.prisma.rentalOrder.update({ where: { id: rentalOrderId }, data: { status: to, ...extra } });
    if (assetTo) {
      for (const oa of o.assets) {
        assertTransition(ASSET_TRANSITIONS, oa.asset.status as AssetStatus, assetTo, '자산');
        await this.prisma.rentalAsset.update({ where: { id: oa.assetId }, data: { status: assetTo } });
        await this.prisma.assetEvent.create({ data: { assetId: oa.assetId, type: eventType, fromStatus: oa.asset.status, toStatus: assetTo } });
      }
    }
    return this.orderWithAssets(rentalOrderId);
  }

  dispatch(rentalOrderId: string, trackingNo?: string) {
    return this.advanceOrder(rentalOrderId, RentalOrderStatus.SHIPPING, AssetStatus.SHIPPING, '배송', { dispatchDate: new Date(), trackingNo });
  }
  markInUse(rentalOrderId: string) {
    return this.advanceOrder(rentalOrderId, RentalOrderStatus.IN_USE, AssetStatus.IN_USE, '사용');
  }
  startReturn(rentalOrderId: string) {
    return this.advanceOrder(rentalOrderId, RentalOrderStatus.RETURNING, AssetStatus.RETURNING, '회수');
  }
  inspect(rentalOrderId: string, conditionGrade = 'A') {
    return this.advanceOrder(rentalOrderId, RentalOrderStatus.INSPECTING, AssetStatus.INSPECTING, '점검', { conditionGrade, returnedAt: new Date() });
  }

  /** 점검 완료: 등급에 따라 자산 가용/수리/폐기 + 사용횟수 증가. */
  async finishInspection(rentalOrderId: string) {
    const o = await this.orderWithAssets(rentalOrderId);
    assertTransition(RENTAL_ORDER_TRANSITIONS, o.status as RentalOrderStatus, RentalOrderStatus.DONE, '렌탈오더');
    await this.prisma.rentalOrder.update({ where: { id: rentalOrderId }, data: { status: RentalOrderStatus.DONE } });
    for (const oa of o.assets) {
      const grade = o.conditionGrade || 'A';
      const next = grade === '폐기' ? AssetStatus.DISPOSED : grade === 'C' ? AssetStatus.REPAIR : AssetStatus.AVAILABLE;
      assertTransition(ASSET_TRANSITIONS, oa.asset.status as AssetStatus, next, '자산');
      await this.prisma.rentalAsset.update({
        where: { id: oa.assetId },
        data: { status: next, totalUses: { increment: 1 }, conditionGrade: grade },
      });
      await this.prisma.assetEvent.create({ data: { assetId: oa.assetId, type: '점검완료', fromStatus: oa.asset.status, toStatus: next } });
    }
    return this.orderWithAssets(rentalOrderId);
  }

  // ── 자산 마스터 ─────────────────────────────────────────
  listAssets() {
    return this.prisma.rentalAsset.findMany({ orderBy: { serial: 'asc' } });
  }
  listOrders() {
    return this.prisma.rentalOrder.findMany({
      include: { assets: { include: { asset: true } }, reservation: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
