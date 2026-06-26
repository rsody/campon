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

/** 전이표 기반 상태 전이 가드. 허용되지 않으면 false. */
export function canTransition<T extends string>(
  table: Record<string, T[]>,
  from: T,
  to: T,
): boolean {
  const allowed = table[from];
  return Array.isArray(allowed) && allowed.includes(to);
}
