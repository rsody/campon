import {
  Injectable,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac } from 'crypto';
import { PaymentStatus } from '@campon/shared';
import { PrismaService } from '../prisma/prisma.service';
import { ReservationsService } from '../reservations/reservations.service';
import { RentalsService } from '../rentals/rentals.service';
import { AuditService } from '../common/audit.service';

/**
 * 결제(mock PG). 멱등키 + 웹훅 서명검증 + reconcile 폴백(ARCH §4.4·4.5).
 * 실제 PG 연동은 TODO. 본 세션은 mock 서명(HMAC)으로 흐름만 검증.
 */
@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reservations: ReservationsService,
    private readonly rentals: RentalsService,
    private readonly audit: AuditService,
  ) {}

  private sign(pgTxnId: string) {
    return createHmac('sha256', process.env.PG_WEBHOOK_SECRET || 'dev-pg')
      .update(pgTxnId)
      .digest('hex');
  }

  /** 예약 결제 인텐트 생성. 멱등키 동일 시 기존 인텐트 반환. */
  async intentForReservation(reservationId: string, idemKey?: string) {
    const r = await this.reservations.get(reservationId);
    if (r.status !== '확정' && r.status !== '결제완료')
      throw new BadRequestException('확정된 예약만 결제할 수 있습니다');
    const existing = await this.prisma.payment.findUnique({ where: { reservationId } });
    if (existing) return this.withSignature(existing);
    const pgTxnId = `mock_${reservationId}`;
    const payment = await this.prisma.payment.create({
      data: {
        kind: 'RESERVATION',
        reservationId,
        amountKrw: r.totalKrw,
        status: PaymentStatus.PENDING,
        idemKey: idemKey ?? null,
        pgTxnId,
      },
    });
    return this.withSignature(payment);
  }

  async intentForOrder(orderId: string, idemKey?: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('주문 없음');
    const existing = await this.prisma.payment.findUnique({ where: { orderId } });
    if (existing) return this.withSignature(existing);
    const pgTxnId = `mock_${orderId}`;
    const payment = await this.prisma.payment.create({
      data: {
        kind: 'ORDER',
        orderId,
        amountKrw: order.amountKrw,
        status: PaymentStatus.PENDING,
        idemKey: idemKey ?? null,
        pgTxnId,
      },
    });
    return this.withSignature(payment);
  }

  private withSignature(payment: any) {
    return { ...payment, mockSignature: this.sign(payment.pgTxnId) };
  }

  /** PG 웹훅 수신: 서명검증 + 멱등 + 상태 확정. */
  async handleWebhook(body: { pgTxnId: string; status: string; signature: string }) {
    if (this.sign(body.pgTxnId) !== body.signature) {
      throw new UnauthorizedException('웹훅 서명 검증 실패');
    }
    const payment = await this.prisma.payment.findFirst({ where: { pgTxnId: body.pgTxnId } });
    if (!payment) throw new NotFoundException('결제 건 없음');
    if (payment.status === PaymentStatus.CAPTURED) return payment; // 멱등
    if (body.status !== 'captured') {
      return this.prisma.payment.update({ where: { id: payment.id }, data: { status: PaymentStatus.FAILED } });
    }
    return this.capture(payment.id);
  }

  /** 결제 확정 + 후속 전이(예약 결제완료 → 렌탈 배정 / 주문 paid). */
  async capture(paymentId: string) {
    const payment = await this.prisma.payment.update({
      where: { id: paymentId },
      data: { status: PaymentStatus.CAPTURED, capturedAt: new Date() },
    });
    await this.audit.log({ actorType: 'system', action: 'payment.captured', entity: 'Payment', entityId: paymentId, after: { amountKrw: payment.amountKrw } });
    if (payment.kind === 'RESERVATION' && payment.reservationId) {
      await this.reservations.markPaid(payment.reservationId);
      await this.rentals.assignForReservation(payment.reservationId);
    }
    if (payment.kind === 'ORDER' && payment.orderId) {
      await this.prisma.order.update({ where: { id: payment.orderId }, data: { status: 'paid' } });
    }
    return payment;
  }

  /** 웹훅 미수신 대비 reconcile(ARCH §4.5): pending을 PG 조회로 재동기화(mock=즉시 capture). */
  async reconcile() {
    const pendings = await this.prisma.payment.findMany({ where: { status: PaymentStatus.PENDING } });
    const results: any[] = [];
    for (const p of pendings) {
      // TODO: 실제 PG 조회 API. mock에서는 reconcile 호출을 미결제로 간주하고 건너뜀.
      results.push({ id: p.id, action: 'left_pending' });
    }
    return { checked: pendings.length, results };
  }
}
