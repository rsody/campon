/**
 * 외부 예약처 어댑터 계약(DATA §4: "제휴 예약솔루션 파편화 → 어댑터 추상화").
 * 제공자(숲나들e/고캠핑…)마다 구현이 다르므로 이 인터페이스 뒤로 숨긴다.
 * 서비스 계층은 이 계약만 알고, 배치 동기화로 DB 캐시에 적재한다.
 * 사용자 요청 경로에서 외부를 직접 호출하지 않는다(DATA §8 쿼터/장애 폴백).
 */

export interface ProviderZone {
  name: string; // 구역(숲속의집/산림문화휴양관/야영데크 등)
  kind?: string; // 숙박|야영
  totalUnits: number;
}

export interface ProviderCampground {
  externalId: string;
  name: string;
  region?: string;
  category?: string;
  addr?: string;
  lat?: number;
  lng?: number;
  intro?: string;
  imageUrl?: string;
  reserveUrl: string; // 실제 예약 진입(딥링크)
  sourceUrl?: string;
  zones: ProviderZone[];
}

export interface ProviderAvailability {
  externalId: string;
  zoneName: string;
  date: string; // YYYY-MM-DD
  status: string; // ForestAvailStatus
  remaining: number;
  totalUnits: number;
  reserveUrl?: string;
}

export interface AvailabilityProvider {
  /** 제공자 식별키(@campon/shared ExternalProvider). */
  readonly key: string;
  /** 마스터(휴양림 + 구역) 목록. 배치 적재의 원천. */
  listCampgrounds(): Promise<ProviderCampground[]>;
  /** 기간 빈자리 스냅샷. from/to 포함. */
  fetchAvailability(externalId: string, from: Date, to: Date): Promise<ProviderAvailability[]>;
  /** 실제 예약 진입 딥링크(date 힌트 선택). */
  buildReserveUrl(externalId: string, date?: string): string;
}
