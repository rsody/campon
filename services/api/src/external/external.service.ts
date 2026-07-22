import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ForestAvailStatus } from '@campon/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { ForestTripProvider } from './providers/foresttrip.provider';
import { AvailabilityProvider } from './providers/provider.interface';
import { atMidnight, addDays } from '../common/dates';

/**
 * 외부 예약처(숲나들e 등) 읽기 서비스 + 배치 동기화.
 * - 사용자 경로: DB 캐시만 읽는다(외부 직접 호출 없음, DATA §8).
 * - 동기화: 운영자/스케줄이 provider→DB 캐시로 적재(멱등 upsert).
 */
@Injectable()
export class ExternalService {
  private readonly log = new Logger('ExternalService');
  private readonly providers: Record<string, AvailabilityProvider>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly foresttrip: ForestTripProvider,
  ) {
    this.providers = { [foresttrip.key]: foresttrip };
  }

  /** 휴양림 목록(지역 필터). 기준시각(syncedAt) 포함. */
  listCampgrounds(provider?: string, region?: string) {
    return this.prisma.externalCampground.findMany({
      where: {
        active: true,
        ...(provider ? { provider } : {}),
        ...(region ? { region } : {}),
      },
      include: { zones: { orderBy: { name: 'asc' } } },
      orderBy: { name: 'asc' },
    });
  }

  async getCampground(id: string) {
    const cg = await this.prisma.externalCampground.findUnique({
      where: { id },
      include: { zones: { orderBy: { name: 'asc' } } },
    });
    if (!cg) throw new NotFoundException('휴양림을 찾을 수 없습니다');
    return cg;
  }

  /**
   * 날짜별 빈자리 캘린더. 각 날짜에 구역별 잔여를 접어 넣고 대표 상태를 계산한다.
   * 데이터 없는 날짜는 응답에서 생략(프론트가 '정보없음'으로 처리).
   */
  async calendar(id: string, from?: string, to?: string) {
    const cg = await this.getCampground(id);
    const start = atMidnight(from ? new Date(from) : new Date());
    const end = atMidnight(to ? new Date(to) : addDays(start, 45));
    const rows = await this.prisma.externalAvailability.findMany({
      where: { campgroundId: id, date: { gte: start, lte: end } },
      include: { zone: { select: { name: true, kind: true } } },
      orderBy: [{ date: 'asc' }, { zoneId: 'asc' }],
    });

    const byDate = new Map<string, any>();
    for (const r of rows) {
      const key = r.date.toISOString().slice(0, 10);
      if (!byDate.has(key)) {
        byDate.set(key, { date: key, remaining: 0, totalUnits: 0, zones: [] as any[] });
      }
      const day = byDate.get(key);
      day.remaining += r.remaining;
      day.totalUnits += r.totalUnits;
      day.zones.push({
        name: r.zone.name,
        kind: r.zone.kind,
        status: r.status,
        remaining: r.remaining,
        totalUnits: r.totalUnits,
      });
    }
    // 날짜 대표 상태: 잔여>0 가용, 전부 추첨이면 추첨, 그 외 마감
    const days = [...byDate.values()].map((d) => {
      let status: string = ForestAvailStatus.FULL;
      if (d.remaining > 0) status = ForestAvailStatus.OPEN;
      else if (d.zones.every((z: any) => z.status === ForestAvailStatus.LOTTERY)) {
        status = ForestAvailStatus.LOTTERY;
      }
      return { ...d, status };
    });

    return {
      campground: {
        id: cg.id,
        name: cg.name,
        region: cg.region,
        category: cg.category,
        addr: cg.addr,
        intro: cg.intro,
        imageUrl: cg.imageUrl,
        reserveUrl: cg.reserveUrl,
        sourceUrl: cg.sourceUrl,
        provider: cg.provider,
      },
      // 정보 기준시각 — 거짓 확신 금지(DATA §5). 프론트에서 "○○ 기준"으로 노출.
      syncedAt: cg.syncedAt,
      range: { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) },
      days,
    };
  }

  /** 빈자리 알림 신청(인앱 E2E). 실예약은 외부라 우리가 할 수 있는 유일한 후킹. */
  async watch(input: {
    campgroundId: string;
    fromDate: string;
    toDate: string;
    memberId?: string;
    email?: string;
    phone?: string;
  }) {
    await this.getCampground(input.campgroundId); // 존재 검증
    const w = await this.prisma.forestWatch.create({
      data: {
        campgroundId: input.campgroundId,
        memberId: input.memberId,
        email: input.email,
        phone: input.phone,
        fromDate: atMidnight(new Date(input.fromDate)),
        toDate: atMidnight(new Date(input.toDate)),
      },
    });
    await this.audit.log({
      actorType: input.memberId ? 'member' : 'system',
      actorId: input.memberId,
      action: 'forest.watch.create',
      entity: 'ForestWatch',
      entityId: w.id,
    });
    return w;
  }

  /**
   * 배치 동기화: provider 마스터·빈자리를 DB 캐시로 적재(멱등).
   * days = 오늘부터 며칠치 빈자리를 채울지.
   */
  async sync(providerKey?: string, days = 60) {
    const targets = providerKey
      ? [this.providers[providerKey]].filter(Boolean)
      : Object.values(this.providers);
    if (!targets.length) throw new NotFoundException('알 수 없는 provider');

    const summary: Array<{ provider: string; campgrounds: number; slots: number }> = [];
    const now = new Date();
    for (const provider of targets) {
      const masters = await provider.listCampgrounds();
      let slotCount = 0;
      for (const m of masters) {
        const cg = await this.prisma.externalCampground.upsert({
          where: { provider_externalId: { provider: provider.key, externalId: m.externalId } },
          create: {
            provider: provider.key,
            externalId: m.externalId,
            name: m.name,
            region: m.region,
            category: m.category,
            addr: m.addr,
            lat: m.lat,
            lng: m.lng,
            intro: m.intro,
            imageUrl: m.imageUrl,
            reserveUrl: m.reserveUrl,
            sourceUrl: m.sourceUrl,
            syncedAt: now,
          },
          update: {
            name: m.name,
            region: m.region,
            category: m.category,
            addr: m.addr,
            intro: m.intro,
            imageUrl: m.imageUrl,
            reserveUrl: m.reserveUrl,
            sourceUrl: m.sourceUrl,
            syncedAt: now,
          },
        });

        // 구역 upsert → 이름→id 매핑
        const zoneIdByName = new Map<string, string>();
        for (const z of m.zones) {
          const zone = await this.prisma.externalZone.upsert({
            where: { campgroundId_name: { campgroundId: cg.id, name: z.name } },
            create: { campgroundId: cg.id, name: z.name, kind: z.kind, totalUnits: z.totalUnits },
            update: { kind: z.kind, totalUnits: z.totalUnits },
          });
          zoneIdByName.set(z.name, zone.id);
        }

        // 빈자리 스냅샷 upsert
        const from = new Date(now);
        const to = addDays(now, days);
        const avail = await provider.fetchAvailability(m.externalId, from, to);
        for (const a of avail) {
          const zoneId = zoneIdByName.get(a.zoneName);
          if (!zoneId) continue;
          const date = atMidnight(new Date(a.date));
          await this.prisma.externalAvailability.upsert({
            where: { zoneId_date: { zoneId, date } },
            create: {
              campgroundId: cg.id,
              zoneId,
              date,
              status: a.status,
              remaining: a.remaining,
              totalUnits: a.totalUnits,
              reserveUrl: a.reserveUrl,
              checkedAt: now,
            },
            update: {
              status: a.status,
              remaining: a.remaining,
              totalUnits: a.totalUnits,
              reserveUrl: a.reserveUrl,
              checkedAt: now,
            },
          });
          slotCount++;
        }
      }
      summary.push({ provider: provider.key, campgrounds: masters.length, slots: slotCount });
    }
    await this.audit.log({ actorType: 'system', action: 'external.sync', entity: 'ExternalCampground', after: summary });
    this.log.log(`sync 완료: ${JSON.stringify(summary)}`);
    return { syncedAt: now, summary };
  }
}
