import { Injectable, ForbiddenException, BadRequestException } from '@nestjs/common';
import { SlotStatus } from '@campon/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AvailabilityService } from '../availability/availability.service';
import { atMidnight } from '../common/dates';

/**
 * 캠핑장 운영자(테넌트) 콘솔. 모든 쿼리에 tenantId(=Owner.id) 격리 적용(ARCH §10).
 * 타 캠핑장/고객 PII 접근 불가.
 */
@Injectable()
export class OwnerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
  ) {}

  private async assertOwnsSite(tenantId: string, siteId: string) {
    const site = await this.prisma.site.findUnique({ where: { id: siteId }, include: { campground: true } });
    if (!site || site.campground.ownerId !== tenantId) {
      throw new ForbiddenException('해당 사이트에 대한 권한이 없습니다');
    }
    return site;
  }

  myCampgrounds(tenantId: string) {
    return this.prisma.campground.findMany({
      where: { ownerId: tenantId },
      include: { sites: true },
    });
  }

  /** 빈자리(인벤토리) 현황 조회. */
  async inventory(tenantId: string, siteId: string, from: Date, to: Date) {
    await this.assertOwnsSite(tenantId, siteId);
    return this.availability.calendar(siteId, from, to);
  }

  /** 빈자리 입력: 날짜 가용/마감 토글(자리확보·반자동 대행, DATA §4). */
  async setSlots(tenantId: string, siteId: string, dates: string[], open: boolean) {
    await this.assertOwnsSite(tenantId, siteId);
    const results: any[] = [];
    for (const d of dates) {
      const date = atMidnight(new Date(d));
      const slot = await this.prisma.availabilitySlot.findUnique({ where: { siteId_date: { siteId, date } } });
      if (slot && (slot.status === SlotStatus.RESERVED || slot.status === SlotStatus.HELD)) {
        throw new BadRequestException(`예약/홀드된 날짜는 변경 불가: ${d}`);
      }
      const status = open ? SlotStatus.OPEN : SlotStatus.BLOCKED;
      const up = await this.prisma.availabilitySlot.upsert({
        where: { siteId_date: { siteId, date } },
        create: { siteId, date, status },
        update: { status },
      });
      results.push(up);
    }
    return results;
  }

  /** 자기 캠핑장 예약 확인(고객 PII 최소 노출). */
  async reservations(tenantId: string) {
    const list = await this.prisma.reservation.findMany({
      where: { campground: { ownerId: tenantId } },
      include: { site: true },
      orderBy: { checkIn: 'asc' },
    });
    // PII 마스킹: 고객 식별자만 노출
    return list.map((r) => ({
      id: r.id,
      siteName: r.site?.name,
      checkIn: r.checkIn,
      checkOut: r.checkOut,
      status: r.status,
      totalKrw: r.totalKrw,
    }));
  }

  settlements(tenantId: string) {
    return this.prisma.settlement.findMany({
      where: { ownerId: tenantId },
      include: { lines: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
