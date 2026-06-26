/**
 * 통합테스트(프롬프트 [테스트/안정화]). 핵심 플로우:
 * 가입→예약→(어드민 확정)→결제(mock)→정산, 어드민 승인, 파트너 인벤토리, 멱등성.
 */
import { execSync } from 'child_process';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import * as bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../src/app.module';

const ADMIN = 'postgresql://campon:campon@127.0.0.1:5433/postgres';

let app: INestApplication;
let http: any;
let prisma: PrismaClient;

// 시드한 자원 식별자
let siteId: string;
let campgroundId: string;
let ownerId: string;

beforeAll(async () => {
  // 테스트 DB 초기화 + 마이그레이션
  execSync(
    `psql "${ADMIN}" -v ON_ERROR_STOP=0 -c "DROP DATABASE IF EXISTS campon_test WITH (FORCE)" -c "CREATE DATABASE campon_test"`,
    { stdio: 'ignore' },
  );
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL },
    stdio: 'ignore',
  });

  prisma = new PrismaClient();
  // 마스터 시드(테스트용 최소)
  await prisma.productSet.createMany({
    data: [
      { code: 'ENTRY', name: '엔트리', priceKrw: 99000 },
      { code: 'STANDARD', name: '중급', priceKrw: 137000, featured: true },
      { code: 'PREMIUM', name: '고급', priceKrw: 187000 },
    ],
  });
  await prisma.user.create({ data: { email: 'admin@campon.local', passwordHash: await bcrypt.hash('admin1234', 4), role: 'admin', name: '관리자' } });
  const owner = await prisma.owner.create({ data: { name: '테스트 운영자', email: 'owner@test.local' } });
  ownerId = owner.id;
  await prisma.user.create({ data: { email: 'owner@campon.local', passwordHash: await bcrypt.hash('owner1234', 4), role: 'owner', tenantId: owner.id } });
  const cg = await prisma.campground.create({ data: { name: '테스트 캠핑장', region: '수도권', partnership: '파일럿', commissionRate: 0.12, ownerId: owner.id, goCampingId: 'test_cg' } });
  campgroundId = cg.id;
  const site = await prisma.site.create({ data: { campgroundId: cg.id, name: 'T-1', capacity: 4 } });
  siteId = site.id;
  await prisma.rentalAsset.create({ data: { serial: 'TEST-TENT-1', purchasePrice: 800000, status: '가용' } });

  const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = mod.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  http = app.getHttpServer();
});

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
});

async function token(email: string, password: string) {
  const res = await request(http).post('/api/v1/auth/login').send({ email, password });
  return res.body.accessToken;
}

describe('health & catalog', () => {
  it('GET /health → ok', async () => {
    const res = await request(http).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
  it('GET /sets → 3종', async () => {
    const res = await request(http).get('/api/v1/sets');
    expect(res.body).toHaveLength(3);
    expect(res.body.map((s: any) => s.priceKrw).sort((a: number, b: number) => a - b)).toEqual([99000, 137000, 187000]);
  });
});

describe('가입→예약→확정→결제→정산 happy path', () => {
  let memberToken: string;
  let adminToken: string;
  let reservationId: string;

  it('회원 가입/로그인', async () => {
    const reg = await request(http).post('/api/v1/auth/register').send({ email: 'cust@test.local', password: 'pw1234', phone: '010-1' });
    expect(reg.status).toBe(201);
    memberToken = reg.body.accessToken;
    expect(reg.body.role).toBe('customer');
    adminToken = await token('admin@campon.local', 'admin1234');
    expect(adminToken).toBeTruthy();
  });

  it('예약 생성(STANDARD) — 멱등', async () => {
    const body = { checkIn: '2026-07-04', checkOut: '2026-07-05', setCode: 'STANDARD' };
    const res = await request(http).post('/api/v1/reservations').set('Authorization', `Bearer ${memberToken}`).set('Idempotency-Key', 'idem-res-1').send(body);
    expect(res.status).toBe(201);
    reservationId = res.body.id;
    expect(res.body.status).toBe('신규');
    expect(res.body.totalKrw).toBe(137000 + 6000); // set + fee
    // 동일 멱등키 재요청 → 동일 예약
    const res2 = await request(http).post('/api/v1/reservations').set('Authorization', `Bearer ${memberToken}`).set('Idempotency-Key', 'idem-res-1').send(body);
    expect(res2.body.id).toBe(reservationId);
  });

  it('어드민 워크플로우: 후보→발송→선택→자리확보→확정', async () => {
    const h = { Authorization: `Bearer ${adminToken}` };
    await request(http).post(`/api/v1/admin/reservations/${reservationId}/candidates`).set(h).send({ candidates: [{ campgroundId, siteId }] }).expect(201);
    await request(http).post(`/api/v1/admin/reservations/${reservationId}/send`).set(h).expect(201);
    await request(http).post(`/api/v1/admin/reservations/${reservationId}/select`).set(h).send({ campgroundId, siteId }).expect(201);
    const sec = await request(http).post(`/api/v1/admin/reservations/${reservationId}/secure`).set(h);
    expect(sec.body.secured).toBe(true);
    const conf = await request(http).post(`/api/v1/admin/reservations/${reservationId}/confirm`).set(h);
    expect(conf.body.status).toBe('확정');
  });

  it('결제(mock): 인텐트 → 웹훅 캡처 → 결제완료 + 렌탈 배정', async () => {
    const intent = await request(http).post('/api/v1/payments/intent').set('Authorization', `Bearer ${memberToken}`).send({ kind: 'RESERVATION', refId: reservationId });
    expect(intent.body.amountKrw).toBe(143000);
    const wh = await request(http).post('/api/v1/webhooks/pg').send({ pgTxnId: intent.body.pgTxnId, status: 'captured', signature: intent.body.mockSignature });
    expect(wh.status).toBe(201);
    const r = await request(http).get(`/api/v1/reservations/${reservationId}`).set('Authorization', `Bearer ${memberToken}`);
    expect(r.body.status).toBe('결제완료');
    expect(r.body.rentalOrder).toBeTruthy();
  });

  it('잘못된 웹훅 서명 거부', async () => {
    const bad = await request(http).post('/api/v1/webhooks/pg').send({ pgTxnId: `mock_${reservationId}`, status: 'captured', signature: 'wrong' });
    expect(bad.status).toBe(401);
  });

  it('진행→물류→완료', async () => {
    const h = { Authorization: `Bearer ${adminToken}` };
    await request(http).post(`/api/v1/admin/reservations/${reservationId}/start`).set(h).expect(201);
    const orders = await request(http).get('/api/v1/admin/logistics').set(h);
    const order = orders.body.find((o: any) => o.reservationId === reservationId);
    expect(order).toBeTruthy();
    await request(http).post(`/api/v1/admin/logistics/${order.id}/dispatch`).set(h).expect(201);
    await request(http).post(`/api/v1/admin/logistics/${order.id}/in-use`).set(h).expect(201);
    await request(http).post(`/api/v1/admin/logistics/${order.id}/return`).set(h).expect(201);
    await request(http).post(`/api/v1/admin/logistics/${order.id}/inspect`).set(h).send({ conditionGrade: 'A' }).expect(201);
    await request(http).post(`/api/v1/admin/logistics/${order.id}/inspect-done`).set(h).expect(201);
    const done = await request(http).post(`/api/v1/admin/reservations/${reservationId}/complete`).set(h);
    expect(done.body.status).toBe('완료');
  });

  it('정산 집계 → 승인(슈퍼관리자 HITL)', async () => {
    const h = { Authorization: `Bearer ${adminToken}` };
    const agg = await request(http).post('/api/v1/admin/settlements/aggregate').set(h).send({ periodStart: '2026-07-01', periodEnd: '2026-07-31' });
    expect(agg.body.length).toBeGreaterThan(0);
    const sid = agg.body[0].id;
    expect(agg.body[0].commissionKrw + agg.body[0].payoutKrw).toBe(agg.body[0].grossKrw); // 잔액 정합
    await request(http).post(`/api/v1/admin/settlements/${sid}/review`).set(h).expect(201);
    await request(http).post(`/api/v1/admin/settlements/${sid}/submit`).set(h).expect(201);
    const approved = await request(http).post(`/api/v1/admin/settlements/${sid}/approve`).set(h);
    expect(approved.body.status).toBe('지급완료');
  });
});

describe('RBAC & 테넌트 격리', () => {
  it('비인증 어드민 접근 거부', async () => {
    const res = await request(http).get('/api/v1/admin/dashboard');
    expect(res.status).toBe(401);
  });
  it('고객이 어드민 엔드포인트 접근 시 403', async () => {
    const t = await (async () => {
      const reg = await request(http).post('/api/v1/auth/register').send({ email: 'cust2@test.local', password: 'pw1234' });
      return reg.body.accessToken;
    })();
    const res = await request(http).get('/api/v1/admin/dashboard').set('Authorization', `Bearer ${t}`);
    expect(res.status).toBe(403);
  });
  it('파트너(owner) 인벤토리 입력/조회', async () => {
    const t = await token('owner@campon.local', 'owner1234');
    const set = await request(http).post('/api/v1/owner/inventory').set('Authorization', `Bearer ${t}`).send({ siteId, dates: ['2026-08-01', '2026-08-02'], open: true });
    expect(set.status).toBe(201);
    const inv = await request(http).get(`/api/v1/owner/inventory?siteId=${siteId}&from=2026-08-01&to=2026-08-03`).set('Authorization', `Bearer ${t}`);
    expect(inv.body.length).toBeGreaterThanOrEqual(2);
  });
});
