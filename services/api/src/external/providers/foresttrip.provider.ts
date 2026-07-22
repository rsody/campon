import { Injectable, Logger } from '@nestjs/common';
import { ExternalProvider, ForestAvailStatus } from '@campon/shared';
import {
  AvailabilityProvider,
  ProviderAvailability,
  ProviderCampground,
} from './provider.interface';
import {
  FORESTTRIP_CAMPGROUNDS,
  FORESTTRIP_RESERVE_BASE,
} from './foresttrip.data';

/**
 * 숲나들e 어댑터.
 *
 * mode(cache|live) 시임:
 *  - cache(기본): 큐레이션 마스터 + 결정적(deterministic) 빈자리 스냅샷을 생성한다.
 *    실시간 크롤링 없이 배치가 채워 넣는 캐시 소스로 동작(DATA §4·§8 원칙 준수).
 *  - live: 숲나들e 실엔드포인트 연동 자리. 정부 예약시스템 ToS·인증·CSRF 사안이라
 *    제휴/합의 전까지 미구현이며, 호출 시 cache로 우아하게 강등(graceful degradation).
 *
 * 실제 예약은 buildReserveUrl 딥링크로 위임한다(인앱 예약 아님).
 */
@Injectable()
export class ForestTripProvider implements AvailabilityProvider {
  readonly key = ExternalProvider.FORESTTRIP;
  private readonly log = new Logger('ForestTripProvider');
  private readonly mode = (process.env.FORESTTRIP_MODE || 'cache').toLowerCase();

  async listCampgrounds(): Promise<ProviderCampground[]> {
    if (this.mode === 'live') {
      this.log.warn('FORESTTRIP_MODE=live 미구현 — cache 마스터로 강등');
    }
    return FORESTTRIP_CAMPGROUNDS;
  }

  async fetchAvailability(externalId: string, from: Date, to: Date): Promise<ProviderAvailability[]> {
    const cg = FORESTTRIP_CAMPGROUNDS.find((c) => c.externalId === externalId);
    if (!cg) return [];
    const out: ProviderAvailability[] = [];
    const d = atUtcMidnight(from);
    const end = atUtcMidnight(to);
    while (d <= end) {
      const iso = d.toISOString().slice(0, 10);
      for (const zone of cg.zones) {
        out.push({
          externalId,
          zoneName: zone.name,
          date: iso,
          totalUnits: zone.totalUnits,
          ...snapshot(externalId, zone.name, zone.totalUnits, d),
          reserveUrl: this.buildReserveUrl(externalId, iso),
        });
      }
      d.setUTCDate(d.getUTCDate() + 1);
    }
    return out;
  }

  buildReserveUrl(externalId: string, _date?: string): string {
    const cg = FORESTTRIP_CAMPGROUNDS.find((c) => c.externalId === externalId);
    return cg?.reserveUrl || FORESTTRIP_RESERVE_BASE;
  }
}

/** 자정 UTC 정규화(날짜 단위 캐시 키). */
function atUtcMidnight(date: Date): Date {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

/** 문자열 시드 → 0..1 결정적 난수(FNV-1a). 재동기화 시 스냅샷 안정성 확보. */
function seeded(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

/**
 * (휴양림, 구역, 날짜) → 빈자리 스냅샷.
 * 주말(금·토)은 잔여가 적고 마감·추첨 확률↑, 성수기(7·8월) 주말은 추첨 노출.
 * 결정적이라 재동기화해도 값이 튀지 않는다(정보 신뢰 유지).
 */
function snapshot(
  externalId: string,
  zoneName: string,
  totalUnits: number,
  date: Date,
): { status: string; remaining: number } {
  const dow = date.getUTCDay(); // 0=일 … 6=토
  const isWeekend = dow === 5 || dow === 6; // 금·토
  const month = date.getUTCMonth() + 1;
  const isPeak = month === 7 || month === 8;
  const r = seeded(`${externalId}|${zoneName}|${date.toISOString().slice(0, 10)}`);

  // 성수기 주말: 추첨제 노출
  if (isPeak && isWeekend && r < 0.55) {
    return { status: ForestAvailStatus.LOTTERY, remaining: 0 };
  }
  // 기본 잔여율: 주말은 낮게
  const baseRate = isWeekend ? 0.15 : 0.55;
  const rate = Math.max(0, Math.min(1, baseRate + (r - 0.5) * 0.6));
  const remaining = Math.round(totalUnits * rate);
  if (remaining <= 0) return { status: ForestAvailStatus.FULL, remaining: 0 };
  return { status: ForestAvailStatus.OPEN, remaining };
}
