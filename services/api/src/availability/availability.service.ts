import { Injectable, ConflictException } from '@nestjs/common';
import { SlotStatus } from '@campon/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { nightsBetween, atMidnight } from '../common/dates';

/**
 * 가용성 SSOT(ARCH §4.1, §10). (siteId,date) 유니크 + 직렬화 트랜잭션으로
 * 더블부킹 0을 보장한다. 홀드→예약→해제 전이를 단일 소유로 관리.
 */
@Injectable()
export class AvailabilityService {
  constructor(private readonly prisma: PrismaService) {}

  /** 사이트의 날짜별 가용 현황 조회(없으면 가용으로 간주). */
  async calendar(siteId: string, from: Date, to: Date) {
    const slots = await this.prisma.availabilitySlot.findMany({
      where: { siteId, date: { gte: atMidnight(from), lte: atMidnight(to) } },
      orderBy: { date: 'asc' },
    });
    return slots;
  }

  /** 해당 기간이 전부 가용(또는 동일 예약 홀드)인지 확인. */
  async isAvailable(siteId: string, checkIn: Date, checkOut: Date, reservationId?: string) {
    const nights = nightsBetween(checkIn, checkOut);
    const slots = await this.prisma.availabilitySlot.findMany({
      where: { siteId, date: { in: nights } },
    });
    const byDate = new Map(slots.map((s) => [s.date.getTime(), s]));
    for (const n of nights) {
      const slot = byDate.get(n.getTime());
      if (!slot) continue; // 슬롯 미존재 = 가용
      const free =
        slot.status === SlotStatus.OPEN ||
        (slot.reservationId && slot.reservationId === reservationId);
      if (!free) return false;
    }
    return true;
  }

  /**
   * 예약을 위해 기간 슬롯을 홀드한다. 직렬화 트랜잭션으로 경쟁 시 1건만 성공.
   * 이미 다른 예약이 점유 중이면 ConflictException(폴백 트리거).
   */
  async hold(siteId: string, checkIn: Date, checkOut: Date, reservationId: string, heldUntil?: Date) {
    const nights = nightsBetween(checkIn, checkOut);
    await this.prisma.$transaction(
      async (tx) => {
        for (const date of nights) {
          const slot = await tx.availabilitySlot.findUnique({
            where: { siteId_date: { siteId, date } },
          });
          if (!slot) {
            await tx.availabilitySlot.create({
              data: {
                siteId,
                date,
                status: SlotStatus.HELD,
                reservationId,
                heldUntil: heldUntil ?? null,
              },
            });
            continue;
          }
          const ownedBySelf = slot.reservationId === reservationId;
          if (
            slot.status !== SlotStatus.OPEN &&
            !ownedBySelf
          ) {
            throw new ConflictException(
              `해당 날짜(${date.toISOString().slice(0, 10)})는 이미 점유되어 있습니다`,
            );
          }
          await tx.availabilitySlot.update({
            where: { id: slot.id },
            data: { status: SlotStatus.HELD, reservationId, heldUntil: heldUntil ?? null },
          });
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /** 홀드된 슬롯을 확정 예약으로 전환. */
  async reserve(reservationId: string) {
    await this.prisma.availabilitySlot.updateMany({
      where: { reservationId },
      data: { status: SlotStatus.RESERVED, heldUntil: null },
    });
  }

  /** 예약 취소/홀드만료 시 슬롯 해제. */
  async release(reservationId: string) {
    await this.prisma.availabilitySlot.updateMany({
      where: { reservationId },
      data: { status: SlotStatus.OPEN, reservationId: null, heldUntil: null },
    });
  }

  /** 만료된 홀드 자동 해제(스케줄/시뮬에서 호출). */
  async expireHolds(now: Date) {
    const expired = await this.prisma.availabilitySlot.findMany({
      where: { status: SlotStatus.HELD, heldUntil: { not: null, lt: now } },
      select: { reservationId: true },
      distinct: ['reservationId'],
    });
    const ids = expired.map((e) => e.reservationId).filter(Boolean) as string[];
    if (ids.length) {
      await this.prisma.availabilitySlot.updateMany({
        where: { reservationId: { in: ids }, status: SlotStatus.HELD },
        data: { status: SlotStatus.OPEN, reservationId: null, heldUntil: null },
      });
    }
    return ids;
  }
}
