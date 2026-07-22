/**
 * @campon/shared — 도메인 상태기계·역할·정책의 단일 정의.
 * SSOT: docs/하네스/ARCH_백엔드_시스템.md(§4.1), docs/자산/운영어드민_기능명세.md.
 * 값(한글)은 문서와 1:1로 맞춘다. API·시뮬레이터·웹이 공통으로 import 한다.
 */

// ── RBAC 역할 (운영어드민 명세 + ARCH §4.2) ─────────────────────────────
export const Role = {
  CUSTOMER: 'customer',
  OPERATOR: 'operator',
  CS: 'cs',
  LOGISTICS: 'logistics',
  ADMIN: 'admin', // 슈퍼관리자
  OWNER: 'owner', // 캠핑장 운영자(테넌트)
} as const;
export type Role = (typeof Role)[keyof typeof Role];

// ── 예약 상태기계 (9상태, 운영어드민 §6·7) ──────────────────────────────
export const ReservationStatus = {
  NEW: '신규',
  CANDIDATE_CREATED: '후보생성',
  CANDIDATE_SENT: '후보발송',
  CUSTOMER_SELECTED: '고객선택',
  SECURING: '자리확보중',
  CONFIRMED: '확정',
  PAID: '결제완료',
  IN_PROGRESS: '진행',
  COMPLETED: '완료',
  CANCELLED: '취소',
} as const;
export type ReservationStatus =
  (typeof ReservationStatus)[keyof typeof ReservationStatus];

export const RESERVATION_TRANSITIONS: Record<ReservationStatus, ReservationStatus[]> = {
  [ReservationStatus.NEW]: [ReservationStatus.CANDIDATE_CREATED, ReservationStatus.CANCELLED],
  [ReservationStatus.CANDIDATE_CREATED]: [ReservationStatus.CANDIDATE_SENT, ReservationStatus.CANCELLED],
  [ReservationStatus.CANDIDATE_SENT]: [ReservationStatus.CUSTOMER_SELECTED, ReservationStatus.CANCELLED],
  [ReservationStatus.CUSTOMER_SELECTED]: [ReservationStatus.SECURING, ReservationStatus.CANCELLED],
  // 자리확보 실패 시 후보발송으로 되돌려 폴백 후보 제시(운영어드민 §5.3)
  [ReservationStatus.SECURING]: [ReservationStatus.CONFIRMED, ReservationStatus.CANDIDATE_SENT, ReservationStatus.CANCELLED],
  [ReservationStatus.CONFIRMED]: [ReservationStatus.PAID, ReservationStatus.CANCELLED],
  [ReservationStatus.PAID]: [ReservationStatus.IN_PROGRESS, ReservationStatus.CANCELLED],
  [ReservationStatus.IN_PROGRESS]: [ReservationStatus.COMPLETED, ReservationStatus.CANCELLED],
  [ReservationStatus.COMPLETED]: [],
  [ReservationStatus.CANCELLED]: [],
};

// ── 렌탈자산 상태기계 (7상태, ARCH §4.1) ────────────────────────────────
export const AssetStatus = {
  INTAKE: '입고대기',
  AVAILABLE: '가용',
  ASSIGNED: '예약배정',
  SHIPPING: '배송중',
  IN_USE: '사용중',
  RETURNING: '회수중',
  INSPECTING: '점검세탁',
  REPAIR: '수리',
  DISPOSED: '폐기',
} as const;
export type AssetStatus = (typeof AssetStatus)[keyof typeof AssetStatus];

export const ASSET_TRANSITIONS: Record<AssetStatus, AssetStatus[]> = {
  [AssetStatus.INTAKE]: [AssetStatus.AVAILABLE],
  [AssetStatus.AVAILABLE]: [AssetStatus.ASSIGNED, AssetStatus.REPAIR, AssetStatus.DISPOSED],
  [AssetStatus.ASSIGNED]: [AssetStatus.SHIPPING, AssetStatus.AVAILABLE],
  [AssetStatus.SHIPPING]: [AssetStatus.IN_USE],
  [AssetStatus.IN_USE]: [AssetStatus.RETURNING],
  [AssetStatus.RETURNING]: [AssetStatus.INSPECTING],
  [AssetStatus.INSPECTING]: [AssetStatus.AVAILABLE, AssetStatus.REPAIR, AssetStatus.DISPOSED],
  [AssetStatus.REPAIR]: [AssetStatus.AVAILABLE, AssetStatus.DISPOSED],
  [AssetStatus.DISPOSED]: [],
};

// ── 렌탈오더(물류) 상태 (운영어드민 §5.5 칸반) ──────────────────────────
export const RentalOrderStatus = {
  ASSIGNED: '예약배정',
  SHIPPING: '배송중',
  IN_USE: '사용중',
  RETURNING: '회수중',
  INSPECTING: '점검세탁',
  DONE: '완료',
} as const;
export type RentalOrderStatus =
  (typeof RentalOrderStatus)[keyof typeof RentalOrderStatus];

export const RENTAL_ORDER_TRANSITIONS: Record<RentalOrderStatus, RentalOrderStatus[]> = {
  [RentalOrderStatus.ASSIGNED]: [RentalOrderStatus.SHIPPING],
  [RentalOrderStatus.SHIPPING]: [RentalOrderStatus.IN_USE],
  [RentalOrderStatus.IN_USE]: [RentalOrderStatus.RETURNING],
  [RentalOrderStatus.RETURNING]: [RentalOrderStatus.INSPECTING],
  [RentalOrderStatus.INSPECTING]: [RentalOrderStatus.DONE],
  [RentalOrderStatus.DONE]: [],
};

// ── 정산 상태 (4상태, 승인=슈퍼관리자 HITL 게이트) ──────────────────────
export const SettlementStatus = {
  AGGREGATED: '집계',
  REVIEWING: '검토',
  AWAITING_APPROVAL: '승인대기',
  PAID: '지급완료',
} as const;
export type SettlementStatus =
  (typeof SettlementStatus)[keyof typeof SettlementStatus];

export const SETTLEMENT_TRANSITIONS: Record<SettlementStatus, SettlementStatus[]> = {
  [SettlementStatus.AGGREGATED]: [SettlementStatus.REVIEWING],
  [SettlementStatus.REVIEWING]: [SettlementStatus.AWAITING_APPROVAL],
  [SettlementStatus.AWAITING_APPROVAL]: [SettlementStatus.PAID],
  [SettlementStatus.PAID]: [],
};

// ── CS 티켓 상태 (4상태) ────────────────────────────────────────────────
export const CSStatus = {
  NEW: '신규',
  IN_PROGRESS: '처리중',
  HOLD: '보류',
  RESOLVED: '해결',
} as const;
export type CSStatus = (typeof CSStatus)[keyof typeof CSStatus];

export const CS_TRANSITIONS: Record<CSStatus, CSStatus[]> = {
  [CSStatus.NEW]: [CSStatus.IN_PROGRESS, CSStatus.HOLD, CSStatus.RESOLVED],
  [CSStatus.IN_PROGRESS]: [CSStatus.HOLD, CSStatus.RESOLVED],
  [CSStatus.HOLD]: [CSStatus.IN_PROGRESS, CSStatus.RESOLVED],
  [CSStatus.RESOLVED]: [],
};

// ── 결제 상태 (ARCH §4.4) ───────────────────────────────────────────────
export const PaymentStatus = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  CAPTURED: 'captured',
  REFUNDED: 'refunded',
  FAILED: 'failed',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

// ── 가용성 슬롯 상태 (가용성 SSOT, ARCH §4.1) ──────────────────────────
export const SlotStatus = {
  OPEN: '가용',
  HELD: '홀드',
  RESERVED: '예약',
  BLOCKED: '마감',
} as const;
export type SlotStatus = (typeof SlotStatus)[keyof typeof SlotStatus];

// ── 외부 예약처 연동 (숲나들e 등, DATA §4 어댑터 모델) ──────────────────
// campon이 재고를 소유하지 않는 외부 채널. 실예약은 딥링크로 위임한다.
export const ExternalProvider = {
  FORESTTRIP: 'FORESTTRIP', // 숲나들e(국립자연휴양림 통합예약, foresttrip.go.kr)
  GOCAMPING: 'GOCAMPING',   // 고캠핑(한국관광공사) — 추후
} as const;
export type ExternalProvider =
  (typeof ExternalProvider)[keyof typeof ExternalProvider];

// 외부 빈자리 상태(배치 캐시 스냅샷). 내부 SlotStatus와 구분한다.
export const ForestAvailStatus = {
  OPEN: '가용',
  FULL: '마감',
  LOTTERY: '추첨',  // 성수기 추첨제 기간
  CLOSED: '미운영', // 정기휴무/운영기간 외
} as const;
export type ForestAvailStatus =
  (typeof ForestAvailStatus)[keyof typeof ForestAvailStatus];

// ── 리드 상태 (운영어드민 §5.2) ─────────────────────────────────────────
export const LeadStatus = {
  NEW: '신규',
  CONSULTING: '상담중',
  CANDIDATE_SENT: '추천발송',
  CONVERTED: '예약전환',
  DORMANT: '휴면',
} as const;
export type LeadStatus = (typeof LeadStatus)[keyof typeof LeadStatus];

// ── 제품 세트 3종 (web/site/index.html 재사용) ──────────────────────────
export interface ProductSetDef {
  code: string;
  name: string;
  priceKrw: number;
  desc: string;
  spec: string[];
  featured?: boolean;
}
export const PRODUCT_SETS: ProductSetDef[] = [
  {
    code: 'ENTRY',
    name: '엔트리',
    priceKrw: 99000,
    desc: '처음 한 번, 가볍게 시작하는 기본 구성.',
    spec: ['2~3인용 텐트', '폴딩 테이블 · 의자', '설치 망치'],
  },
  {
    code: 'STANDARD',
    name: '중급',
    priceKrw: 137000,
    desc: '가족이 함께 쓰기 좋은 넉넉한 구성.',
    spec: ['4인용 거실형 텐트', '테이블 · 의자 2', '설치 망치 · 그라운드시트'],
    featured: true,
  },
  {
    code: 'PREMIUM',
    name: '고급',
    priceKrw: 187000,
    desc: '자주 가는 가족을 위한 완성형 구성.',
    spec: ['대형 거실형 텐트', '테이블 · 의자 4', '망치 · 매트 · 수납'],
  },
];

// ── 취소/환불 정책 (이용약관 §10 예시값) ───────────────────────────────
// TODO(LEGAL): 소비자분쟁해결기준 대비 법무 확정 전까지 예시값. docs/템플릿/이용약관_렌탈약관_초안.md §10.
export interface RefundTier {
  daysBefore: number; // 캠핑일 기준 N일 전 이상
  refundRate: number; // 0~1
}
export const REFUND_TIERS: RefundTier[] = [
  { daysBefore: 10, refundRate: 1.0 },
  { daysBefore: 7, refundRate: 0.9 },
  { daysBefore: 5, refundRate: 0.7 },
  { daysBefore: 3, refundRate: 0.5 },
  { daysBefore: 0, refundRate: 0.0 }, // 1일전~당일/노쇼: TODO 법무 확정
];

/** 캠핑일까지 남은 일수로 환불율을 계산. */
export function refundRateForDaysBefore(daysBefore: number): number {
  for (const tier of REFUND_TIERS) {
    if (daysBefore >= tier.daysBefore) return tier.refundRate;
  }
  return 0;
}

// 캠핑장 정산 기본 수수료율 (더미데이터 리허설: 자라섬 12%). TODO: 제휴계약별 확정.
export const DEFAULT_COMMISSION_RATE = 0.12;

// 예약 접수 수수료(1박 기준). 프론트 가격요약·백엔드 pricing 공용 SSOT. TODO(BM/FIN): 정책 확정.
export const RESERVATION_FEE_KRW = 6000;

/** 예약 상태별 소비자 안내 문구(다음 단계·의미). 프론트 표시 전용. */
export const RESERVATION_STATUS_GUIDE: Record<string, string> = {
  신규: '접수되었습니다. 운영자가 자리를 확인한 뒤 후보를 안내드립니다.',
  후보생성: '운영자가 가능한 캠핑장 후보를 준비하고 있습니다.',
  후보발송: '추천 후보를 보내드렸습니다. 원하시는 자리를 선택해 주세요.',
  고객선택: '선택하신 자리로 예약을 확보하는 중입니다.',
  자리확보중: '캠핑장에 자리를 확보하고 있습니다. 잠시만 기다려 주세요.',
  확정: '자리가 확정되었습니다. 결제하시면 예약이 완료됩니다.',
  결제완료: '결제가 완료되었습니다. 즐거운 캠핑 되세요!',
  진행: '이용 중인 예약입니다.',
  완료: '이용이 완료된 예약입니다.',
  취소: '취소된 예약입니다.',
};

/** 소비자가 직접 취소할 수 있는 상태(결제 이후·이용중·완료는 고객센터 경유). */
export const MEMBER_CANCELLABLE_STATUSES: readonly string[] = [
  '신규',
  '후보생성',
  '후보발송',
  '고객선택',
  '자리확보중',
  '확정',
];

/** 전이표 기반 상태 전이 가드. 허용되지 않으면 false. */
export function canTransition<T extends string>(
  table: Record<string, T[]>,
  from: T,
  to: T,
): boolean {
  const allowed = table[from];
  return Array.isArray(allowed) && allowed.includes(to);
}
