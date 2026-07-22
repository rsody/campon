import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  ReservationStatus,
  RESERVATION_TRANSITIONS,
  refundRateForDaysBefore,
  RESERVATION_FEE_KRW,
  MEMBER_CANCELLABLE_STATUSES,
} from '@campon/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AvailabilityService } from '../availability/availability.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../common/audit.service';
import { assertTransition } from '../common/transition';
import { atMidnight } from '../common/dates';

export interface CreateReservationInput {
  memberId: string;
  campgroundId?: string;
  siteId?: string;
  checkIn: Date | string;
  checkOut: Date | string;
  setCode?: string;
  optionKrw?: number;
  influencerCode?: string;
}

@Injectable()
export class ReservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  private async pricing(setCode?: string, optionKrw = 0) {
    let rentalKrw = 0;
    if (setCode) {
      const set = await this.prisma.productSet.findUnique({ where: { code: setCode } });
      if (!set) throw new BadRequestException('존재하지 않는 세트 코드');
      rentalKrw = set.priceKrw;
    }
    const feeKrw = RESERVATION_FEE_KRW;
    return { rentalKrw, feeKrw, optionKrw, totalKrw: rentalKrw + feeKrw + optionKrw };
  }

  /** 사람이 읽는 예약번호: CP-<체크인YYYYMMDD>-<cuid 끝 4자리 대문자>. */
  private buildCode(checkIn: Date, id: string) {
    const ymd = atMidnight(checkIn).toISOString().slice(0, 10).replace(/-/g, '');
    return `CP-${ymd}-${id.slice(-4).toUpperCase()}`;
  }

  /** 예약 날짜 유효성: 과거 체크인 금지, 체크아웃은 체크인보다 뒤. */
  private assertDates(checkIn: Date, checkOut: Date) {
    const ci = atMidnight(checkIn);
    const co = atMidnight(checkOut);
    const today = atMidnight(new Date());
    if (Number.isNaN(ci.getTime()) || Number.isNaN(co.getTime())) {
      throw new BadRequestException('날짜 형식이 올바르지 않습니다');
    }
    if (ci < today) throw new BadRequestException('체크인 날짜는 오늘 이후로 선택해 주세요');
    if (co <= ci) throw new BadRequestException('체크아웃은 체크인 다음 날 이후여야 합니다');
  }

  async create(input: CreateReservationInput) {
    const checkIn = atMidnight(new Date(input.checkIn));
    const checkOut = atMidnight(new Date(input.checkOut));
    this.assertDates(checkIn, checkOut);
    const p = await this.pricing(input.setCode, input.optionKrw ?? 0);
    const r = await this.prisma.reservation.create({
      data: {
        memberId: input.memberId,
        campgroundId: input.campgroundId,
        siteId: input.siteId,
        checkIn,
        checkOut,
        status: ReservationStatus.NEW,
        setCode: input.setCode,
        influencerCode: input.influencerCode,
        ...p,
      },
    });
    const withCode = await this.prisma.reservation.update({
      where: { id: r.id },
      data: { code: this.buildCode(checkIn, r.id) },
      include: { campground: true, site: true },
    });
    await this.audit.log({ actorType: 'member', actorId: input.memberId, action: 'reservation.create', entity: 'Reservation', entityId: r.id });
    // 접수 확인 알림(mock 기록 — 실채널은 NotificationsService TODO)
    await this.notifications.send({
      recipientType: 'MEMBER',
      recipientId: input.memberId,
      type: 'reservation.received',
      payload: { reservationId: r.id, code: withCode.code, totalKrw: withCode.totalKrw },
    });
    return withCode;
  }

  async get(id: string) {
    const r = await this.prisma.reservation.findUnique({
      where: { id },
      include: { campground: true, site: true, payment: true, rentalOrder: true },
    });
    if (!r) throw new NotFoundException('예약을 찾을 수 없습니다');
    return r;
  }

  private async transition(id: string, to: ReservationStatus, extra: any = {}) {
    const r = await this.get(id);
    assertTransition(RESERVATION_TRANSITIONS, r.status as ReservationStatus, to, '예약');
    const updated = await this.prisma.reservation.update({
      where: { id },
      data: { status: to, ...extra },
    });
    await this.audit.log({ actorType: 'system', action: 'reservation.transition', entity: 'Reservation', entityId: id, before: { status: r.status }, after: { status: to } });
    return updated;
  }

  /** 운영자: 후보 캠핑장/사이트 생성(운영어드민 §5.3). */
  async generateCandidates(id: string, candidates: any[]) {
    return this.transition(id, ReservationStatus.CANDIDATE_CREATED, { candidates });
  }

  /** 후보 고객 발송 + 알림. */
  async sendCandidates(id: string) {
    const r = await this.transition(id, ReservationStatus.CANDIDATE_SENT);
    await this.notifications.send({ recipientType: 'MEMBER', recipientId: r.memberId, type: 'candidate.sent' });
    return r;
  }

  /** 고객 선택: 캠핑장/사이트/날짜 확정 입력. */
  async customerSelect(id: string, sel: { campgroundId: string; siteId: string; checkIn?: Date | string; checkOut?: Date | string }) {
    const extra: any = { campgroundId: sel.campgroundId, siteId: sel.siteId };
    if (sel.checkIn) extra.checkIn = atMidnight(new Date(sel.checkIn));
    if (sel.checkOut) extra.checkOut = atMidnight(new Date(sel.checkOut));
    return this.transition(id, ReservationStatus.CUSTOMER_SELECTED, extra);
  }

  /**
   * 자리확보: 슬롯 홀드 시도(HITL — 운영자가 캠핑장 확인). 점유 충돌 시
   * 후보발송으로 되돌려 폴백 후보 제시(운영어드민 §5.3, DATA §4).
   */
  async secure(id: string, holdMinutes = 30) {
    const r = await this.get(id);
    if (!r.siteId) throw new BadRequestException('사이트가 선택되지 않았습니다');
    await this.transition(id, ReservationStatus.SECURING);
    try {
      const heldUntil = new Date(Date.now() + holdMinutes * 60_000);
      await this.availability.hold(r.siteId, r.checkIn, r.checkOut, id, heldUntil);
      return { secured: true, reservation: await this.get(id) };
    } catch (e) {
      // 폴백: 후보발송 단계로 되돌림
      await this.transition(id, ReservationStatus.CANDIDATE_SENT);
      return { secured: false, reason: (e as Error).message, reservation: await this.get(id) };
    }
  }

  /** 확정: 슬롯 예약 전환 + 결제 링크 알림. */
  async confirm(id: string) {
    const r = await this.transition(id, ReservationStatus.CONFIRMED);
    await this.availability.reserve(id);
    await this.notifications.send({ recipientType: 'MEMBER', recipientId: r.memberId, type: 'payment.link', payload: { reservationId: id, amountKrw: r.totalKrw } });
    return r;
  }

  /** 결제 완료 처리(PaymentsService에서 호출). */
  async markPaid(id: string) {
    return this.transition(id, ReservationStatus.PAID);
  }

  async start(id: string) {
    return this.transition(id, ReservationStatus.IN_PROGRESS);
  }

  async complete(id: string) {
    return this.transition(id, ReservationStatus.COMPLETED);
  }

  /** 취소 + 슬롯 해제 + 환불액 계산(이용약관 §10, HITL 환불 승인은 별도). */
  async cancel(id: string, reason: string, asOf = new Date()) {
    const r = await this.get(id);
    const daysBefore = Math.floor((atMidnight(r.checkIn).getTime() - atMidnight(asOf).getTime()) / 86_400_000);
    const rate = refundRateForDaysBefore(daysBefore);
    const paid = r.payment?.status === 'captured' ? r.payment.amountKrw : 0;
    const refundKrw = Math.round(paid * rate);
    await this.transition(id, ReservationStatus.CANCELLED);
    await this.availability.release(id);
    await this.notifications.send({ recipientType: 'MEMBER', recipientId: r.memberId, type: 'reservation.cancelled', payload: { reason, refundKrw, rate } });
    await this.audit.log({ actorType: 'system', action: 'reservation.cancel', entity: 'Reservation', entityId: id, after: { reason, refundKrw, rate } });
    return { refundKrw, rate, daysBefore };
  }

  /** 소비자 본인 예약 조회(소유권 확인). 스태프는 get()으로 전체 접근. */
  async getForMember(id: string, memberId: string) {
    const r = await this.get(id);
    if (r.memberId !== memberId) throw new NotFoundException('예약을 찾을 수 없습니다');
    return r;
  }

  /** 소비자 본인 예약 취소(결제 전 상태만). 결제완료 이후는 고객센터 경유. */
  async cancelByMember(id: string, memberId: string, reason = '고객 요청') {
    const r = await this.get(id);
    if (r.memberId !== memberId) throw new NotFoundException('예약을 찾을 수 없습니다');
    if (!MEMBER_CANCELLABLE_STATUSES.includes(r.status)) {
      throw new BadRequestException('현재 상태에서는 직접 취소할 수 없습니다. 고객센터로 문의해 주세요.');
    }
    await this.cancel(id, reason);
    return this.getForMember(id, memberId);
  }

  listForMember(memberId: string) {
    return this.prisma.reservation.findMany({
      where: { memberId },
      include: { campground: true, site: true, payment: true, rentalOrder: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  listAll(status?: string) {
    return this.prisma.reservation.findMany({
      where: status ? { status } : undefined,
      include: { campground: true, site: true, payment: true, rentalOrder: true, member: { select: { email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
  }
}
