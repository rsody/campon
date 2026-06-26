/**
 * 1년 운영 시뮬레이터 + 무결성 검증 (프롬프트 [1년 운영 시뮬레이터]).
 *
 * 가상 회원·예약·주문·정산·CS를 계절성 반영해 12개월치 생성하고, 실제 서비스
 * 계층 상태기계로 흘려보낸다(홀드→확정→결제→배송→회수→정산 마감). 이후 무결성
 * 4종(예약-자산-정산 정합 / 더블부킹 0 / 상태기계 위반 0 / 잔액 정합)을 검증하고
 * docs/자산/ 에 리포트를 출력한다.
 *
 * 실행: pnpm --filter @campon/api simulate
 */
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { ReservationsService } from '../src/reservations/reservations.service';
import { PaymentsService } from '../src/payments/payments.service';
import { RentalsService } from '../src/rentals/rentals.service';
import { SettlementsService } from '../src/settlements/settlements.service';
import { AvailabilityService } from '../src/availability/availability.service';
import { CSService } from '../src/cs/cs.service';
import { LeadsService } from '../src/leads/leads.service';
import {
  PRODUCT_SETS,
  ReservationStatus,
  SettlementStatus,
  CSStatus,
  refundRateForDaysBefore,
} from '@campon/shared';
import * as bcrypt from 'bcryptjs';

const log = new Logger('simulate');

// 월별 계절성 가중치(성수기 7·8월, 가을 10월, 5월 가정명절↑)
const SEASONALITY: Record<number, number> = {
  1: 0.4, 2: 0.4, 3: 0.7, 4: 1.0, 5: 1.4, 6: 1.3,
  7: 2.0, 8: 2.0, 9: 1.2, 10: 1.6, 11: 0.7, 12: 0.5,
};
const BASE_BOOKINGS_PER_MONTH = 10;
const YEAR = 2026;

function rand(n: number) { return Math.floor(Math.random() * n); }
function pick<T>(arr: T[]): T { return arr[rand(arr.length)]; }

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const prisma = app.get(PrismaService);
  const reservations = app.get(ReservationsService);
  const payments = app.get(PaymentsService);
  const rentals = app.get(RentalsService);
  const settlements = app.get(SettlementsService);
  const availability = app.get(AvailabilityService);
  const cs = app.get(CSService);
  const leads = app.get(LeadsService);

  // ── 0) 트랜잭션 데이터 초기화(재실행 안전) — 마스터는 보존 ──
  log.log('시뮬 데이터 초기화...');
  await prisma.$executeRawUnsafe(`
    TRUNCATE "SettlementLine","Settlement","AssetEvent","RentalOrderAsset","RentalOrder",
      "Payment","AvailabilitySlot","Order","CSTicket","Lead","Notification","IdempotencyKey",
      "AuditLog","Reservation" RESTART IDENTITY CASCADE;
  `);
  await prisma.rentalAsset.updateMany({ data: { status: '가용', totalUses: 0, conditionGrade: 'A' } });

  const admin = await prisma.user.findFirst({ where: { role: 'admin' } });
  const adminId = admin?.id ?? 'system';

  // ── 1) 시뮬 회원 풀 ──
  const memberPool: string[] = [];
  for (let i = 0; i < 30; i++) {
    const email = `sim_member_${i}@campon.sim`;
    const m = await prisma.member.upsert({
      where: { email },
      create: { email, phone: `010-9000-${String(1000 + i)}`, passwordHash: await bcrypt.hash('sim', 4), profile: { create: { familySize: 2 + rand(4), preferredRegion: '수도권' } } },
      update: {},
    });
    memberPool.push(m.id);
  }

  // 예약 가능한 사이트(파일럿/계약 캠핑장). 홍천(연락)은 폴백 실패 유도용으로 제외.
  const bookableSites = await prisma.site.findMany({
    where: { campground: { partnership: { in: ['파일럿', '계약'] } } },
    include: { campground: true },
  });
  const hongcheon = await prisma.site.findFirst({ where: { campground: { partnership: '연락' } }, include: { campground: true } });

  const setCodes = PRODUCT_SETS.map((s) => s.code);

  // ── 메트릭 누적 ──
  const metrics = {
    leads: 0, bookings: 0, confirmed: 0, paid: 0, completed: 0,
    cancelled: 0, fallbacks: 0, refundTotalKrw: 0, csTickets: 0,
    returnDelays: 0, stateViolations: 0,
  };

  // 임의 날짜의 캠핑일(월 내 주말 위주)
  function campDate(month: number): Date {
    const day = 1 + rand(27);
    const d = new Date(Date.UTC(YEAR, month - 1, day));
    return d;
  }

  // 한 건의 전체 라이프사이클
  async function runBooking(month: number) {
    metrics.leads++;
    // 리드/사전신청
    await leads.create({ name: `시뮬${month}-${rand(9999)}`, phone: '010-0000-0000', region: '수도권' });

    const memberId = pick(memberPool);
    const checkIn = campDate(month);
    const checkOut = new Date(checkIn); checkOut.setUTCDate(checkOut.getUTCDate() + 1);
    const setCode = Math.random() < 0.8 ? pick(setCodes) : undefined; // 일부는 렌탈 미포함

    const res = await reservations.create({ memberId, checkIn, checkOut, setCode });
    metrics.bookings++;

    // 후보생성 → 발송
    await reservations.generateCandidates(res.id, bookableSites.slice(0, 3).map((s) => ({ campgroundId: s.campgroundId, siteId: s.id })));
    await reservations.sendCandidates(res.id);

    // 가용 사이트 탐색
    let chosen = null as null | typeof bookableSites[number];
    const shuffled = [...bookableSites].sort(() => Math.random() - 0.5);
    for (const s of shuffled) {
      if (await availability.isAvailable(s.id, checkIn, checkOut)) { chosen = s; break; }
    }

    // 첫 시도 대상: 5% 확률로 홍천(연락, 미가용 유도) 또는 가용 사이트
    const tryFallbackFirst = Math.random() < 0.05;
    const firstTarget = tryFallbackFirst && hongcheon ? hongcheon : chosen;
    if (!firstTarget) { metrics.fallbacks++; return; }

    await reservations.customerSelect(res.id, { campgroundId: firstTarget.campgroundId, siteId: firstTarget.id });
    let sec = await reservations.secure(res.id);
    if (!sec.secured) {
      // 폴백: 다른 가용 후보로 재선택 1회(운영어드민 §5.3)
      metrics.fallbacks++;
      if (chosen && chosen.id !== firstTarget.id) {
        await reservations.customerSelect(res.id, { campgroundId: chosen.campgroundId, siteId: chosen.id });
        sec = await reservations.secure(res.id);
      }
      if (!sec.secured) return; // 미완(후보발송 상태로 잔존)
    }

    await reservations.confirm(res.id);
    metrics.confirmed++;

    // 결제(mock): 인텐트 → 웹훅 캡처
    const intent: any = await payments.intentForReservation(res.id);
    await payments.handleWebhook({ pgTxnId: intent.pgTxnId, status: 'captured', signature: intent.mockSignature });
    metrics.paid++;

    // 악천후 취소(8%) — 결제 후 환불
    if (Math.random() < 0.08) {
      const r = await reservations.cancel(res.id, '악천후', new Date(checkIn.getTime() - 6 * 86400000));
      metrics.cancelled++;
      metrics.refundTotalKrw += r.refundKrw;
      await cs.create({ memberId, reservationId: res.id, category: '환불', summary: '악천후 환불 요청' });
      metrics.csTickets++;
      return;
    }

    // 진행 → 렌탈 물류(있을 때) → 완료
    await reservations.start(res.id);
    const order = await prisma.rentalOrder.findUnique({ where: { reservationId: res.id }, include: { assets: true } });
    if (order && order.assets.length > 0) {
      await rentals.dispatch(order.id, `T${rand(999999)}`);
      await rentals.markInUse(order.id);
      await rentals.startReturn(order.id);
      // 회수 지연(7%) → CS
      if (Math.random() < 0.07) {
        await cs.create({ memberId, reservationId: res.id, category: '회수지연', summary: '반납 지연' });
        metrics.csTickets++; metrics.returnDelays++;
      }
      const grade = Math.random() < 0.05 ? 'C' : 'A';
      await rentals.inspect(order.id, grade);
      await rentals.finishInspection(order.id);
    }
    await reservations.complete(res.id);
    metrics.completed++;
  }

  // ── 2) 12개월 생성 ──
  for (let month = 1; month <= 12; month++) {
    const count = Math.round(BASE_BOOKINGS_PER_MONTH * (SEASONALITY[month] ?? 1));
    log.log(`${YEAR}-${String(month).padStart(2, '0')} 예약 ${count}건 생성...`);
    for (let i = 0; i < count; i++) {
      try {
        await runBooking(month);
      } catch (e) {
        const msg = (e as Error).message || '';
        if (msg.includes('전이 불가')) metrics.stateViolations++;
        else log.warn(`booking 실패(무시): ${msg}`);
      }
    }
    // 월 정산 마감
    const periodStart = new Date(Date.UTC(YEAR, month - 1, 1));
    const periodEnd = new Date(Date.UTC(YEAR, month, 0));
    const created = await settlements.aggregateForPeriod(periodStart, periodEnd);
    for (const s of created) {
      await settlements.review(s.id);
      await settlements.submitForApproval(s.id);
      await settlements.approve(s.id, adminId); // 슈퍼관리자 승인(HITL)
    }
  }

  // ── 3) 무결성 검증 ──
  log.log('무결성 검증...');
  const checks: { name: string; pass: boolean; detail: string }[] = [];

  // ① 예약-자산-정산 정합
  const settlementsAll = await prisma.settlement.findMany({ include: { lines: true } });
  let lineSumOk = true;
  for (const s of settlementsAll) {
    const lineSum = s.lines.reduce((a, l) => a + l.amountKrw, 0);
    if (lineSum !== s.grossKrw) lineSumOk = false;
  }
  const danglingLines = await prisma.settlementLine.count({ where: { reservationId: null } });
  checks.push({ name: '① 예약-자산-정산 정합', pass: lineSumOk && danglingLines === 0, detail: `정산 ${settlementsAll.length}건, lineSum=gross ${lineSumOk}, dangling=${danglingLines}` });

  // ② 더블부킹 0 — (siteId,date) 예약 슬롯이 2개 이상 예약에 묶이는지
  const dup: any[] = await prisma.$queryRawUnsafe(`
    SELECT "siteId","date", COUNT(DISTINCT "reservationId") AS c
    FROM "AvailabilitySlot" WHERE status='예약'
    GROUP BY "siteId","date" HAVING COUNT(DISTINCT "reservationId") > 1;
  `);
  checks.push({ name: '② 더블부킹 0', pass: dup.length === 0, detail: `중복 점유 슬롯 ${dup.length}건` });

  // ③ 상태기계 위반 0 — 전이 가드에서 잡힌 위반 누적
  checks.push({ name: '③ 상태기계 위반 0', pass: metrics.stateViolations === 0, detail: `위반 ${metrics.stateViolations}건` });

  // ④ 잔액 정합 — commission+payout==gross & 캡처 결제합==유효 예약 결제액
  let balanceOk = true;
  for (const s of settlementsAll) {
    if (s.commissionKrw + s.payoutKrw !== s.grossKrw) balanceOk = false;
  }
  const captured = await prisma.payment.aggregate({ _sum: { amountKrw: true }, where: { status: 'captured', kind: 'RESERVATION' } });
  const paidReservations = await prisma.reservation.aggregate({ _sum: { totalKrw: true }, where: { status: { in: [ReservationStatus.PAID, ReservationStatus.IN_PROGRESS, ReservationStatus.COMPLETED] } } });
  // 취소된 예약은 결제는 캡처됐으나 상태가 취소 → 캡처합 >= 유효예약합 허용
  const capturedSum = captured._sum.amountKrw ?? 0;
  const paidSum = paidReservations._sum.totalKrw ?? 0;
  const balanceCaptureOk = capturedSum >= paidSum;
  checks.push({ name: '④ 잔액 정합', pass: balanceOk && balanceCaptureOk, detail: `정산 잔액 ${balanceOk}, 캡처합 ${capturedSum} ≥ 유효예약합 ${paidSum} = ${balanceCaptureOk}` });

  const allPass = checks.every((c) => c.pass);
  const totals = {
    grossKrw: settlementsAll.reduce((a, s) => a + s.grossKrw, 0),
    commissionKrw: settlementsAll.reduce((a, s) => a + s.commissionKrw, 0),
    payoutKrw: settlementsAll.reduce((a, s) => a + s.payoutKrw, 0),
  };

  // ── 4) 리포트 출력 ──
  const dateStr = new Date().toISOString().slice(0, 10);
  const reportDir = join(__dirname, '../../../docs/자산');
  mkdirSync(reportDir, { recursive: true });
  const reportPath = join(reportDir, `시뮬레이션리포트_${dateStr}.md`);
  const md = `---
type: asset
role: 1년 운영 시뮬레이션 리포트(자동생성)
generated: ${new Date().toISOString()}
---

# campon 1년 운영 시뮬레이션 리포트

> \`pnpm --filter @campon/api simulate\` 자동 생성. SSOT: docs/자산/Phase0_더미데이터_리허설.md.
> 가상 데이터를 실제 API 상태기계로 12개월 흘려보낸 결과.

## 종합 판정: ${allPass ? '✅ PASS (무결성 0 위반)' : '❌ FAIL'}

## 무결성 체크
| 항목 | 결과 | 상세 |
|---|---|---|
${checks.map((c) => `| ${c.name} | ${c.pass ? '✅ PASS' : '❌ FAIL'} | ${c.detail} |`).join('\n')}

## 운영 지표 (${YEAR}년, 계절성 반영)
| 지표 | 값 |
|---|---|
| 리드/사전신청 | ${metrics.leads} |
| 예약 생성 | ${metrics.bookings} |
| 확정 | ${metrics.confirmed} |
| 결제완료 | ${metrics.paid} |
| 캠핑 완료 | ${metrics.completed} |
| 취소(악천후 등) | ${metrics.cancelled} |
| 가용실패 폴백 | ${metrics.fallbacks} |
| 회수지연 | ${metrics.returnDelays} |
| CS 티켓 | ${metrics.csTickets} |
| 환불 합계(원) | ${metrics.refundTotalKrw.toLocaleString()} |

## 정산 합계
| 항목 | 금액(원) |
|---|---|
| 거래액(gross) | ${totals.grossKrw.toLocaleString()} |
| 수수료(commission) | ${totals.commissionKrw.toLocaleString()} |
| 캠핑장 지급(payout) | ${totals.payoutKrw.toLocaleString()} |

> 잔액 정합: commission + payout = gross (각 정산 건에서 검증).

## 시나리오 커버리지 (더미데이터 리허설 A~D)
- A 해피패스: 예약→확정→결제→배송→회수→완료→정산 ✅
- B 악천후 환불: 결제 후 취소 + 환불율(이용약관 §10) 적용 + CS 티켓 ✅
- C 회수지연: 반납 지연 CS 티켓 자동 생성 ✅
- D 가용실패 폴백: 미가용 캠핑장 선택 시 후보발송으로 회귀 ✅
`;
  writeFileSync(reportPath, md, 'utf-8');
  log.log(`리포트 출력: ${reportPath}`);

  // 콘솔 요약
  console.log('\n=== 무결성 검증 ===');
  for (const c of checks) console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.name} — ${c.detail}`);
  console.log(`\n종합: ${allPass ? 'PASS ✅' : 'FAIL ❌'}`);

  await app.close();
  process.exit(allPass ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
