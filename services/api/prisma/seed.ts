/**
 * 멱등 시드. 재실행해도 안전(upsert). 더미데이터 리허설(Phase0_더미데이터_리허설.md) 기반.
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PRODUCT_SETS } from '@campon/shared';

const prisma = new PrismaClient();

async function main() {
  // ── 제품 세트 3종 ───────────────────────────────────────
  for (const s of PRODUCT_SETS) {
    await prisma.productSet.upsert({
      where: { code: s.code },
      create: { code: s.code, name: s.name, priceKrw: s.priceKrw, descr: s.desc, featured: !!s.featured },
      update: { name: s.name, priceKrw: s.priceKrw, descr: s.desc, featured: !!s.featured },
    });
  }

  // ── 슈퍼관리자 ──────────────────────────────────────────
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@campon.local';
  const adminPw = process.env.SEED_ADMIN_PASSWORD || 'admin1234';
  await prisma.user.upsert({
    where: { email: adminEmail },
    create: { email: adminEmail, passwordHash: await bcrypt.hash(adminPw, 10), role: 'admin', name: '슈퍼관리자' },
    update: {},
  });

  // ── 캠핑장 운영자(테넌트) + 오너 계정 ──────────────────
  const owner = await prisma.owner.upsert({
    where: { email: 'jara@campon.local' },
    create: { name: '자라섬 운영자', email: 'jara@campon.local' },
    update: {},
  });
  await prisma.user.upsert({
    where: { email: 'owner@campon.local' },
    create: { email: 'owner@campon.local', passwordHash: await bcrypt.hash('owner1234', 10), role: 'owner', name: '자라섬오토 운영자', tenantId: owner.id },
    update: { tenantId: owner.id },
  });

  // ── 캠핑장 / 사이트 (더미데이터 리허설) ────────────────
  const campgrounds = [
    { key: 'jara', name: '자라섬오토캠핑', region: '수도권', type: '오토', partnership: '파일럿', settlementType: '수수료', commissionRate: 0.12, ownerId: owner.id, sites: ['A-1', 'A-2', 'A-3'] },
    { key: 'yangpyeong', name: '양평그린숲', region: '수도권', type: '글램핑/오토', partnership: '계약', settlementType: '사입', commissionRate: 0.0, ownerId: null, sites: ['G-1', 'G-2'] },
    { key: 'hongcheon', name: '홍천 별빛노지', region: '강원', type: '오토', partnership: '연락', settlementType: '수수료', commissionRate: 0.12, ownerId: null, sites: ['N-1'] },
  ];
  for (const c of campgrounds) {
    const cg = await prisma.campground.upsert({
      where: { goCampingId: `seed_${c.key}` },
      create: {
        goCampingId: `seed_${c.key}`,
        name: c.name, region: c.region, type: c.type,
        partnership: c.partnership, settlementType: c.settlementType, commissionRate: c.commissionRate,
        ownerId: c.ownerId ?? undefined,
      },
      update: { name: c.name, ownerId: c.ownerId ?? undefined },
    });
    for (const sName of c.sites) {
      const existing = await prisma.site.findFirst({ where: { campgroundId: cg.id, name: sName } });
      if (!existing) {
        await prisma.site.create({ data: { campgroundId: cg.id, name: sName, capacity: 4 } });
      }
    }
  }

  // ── 렌탈 자산 (텐트 3대) ────────────────────────────────
  const assets = [
    { serial: 'TENT-001', brand: 'Kovea', model: 'Nest W', purchasePrice: 800000 },
    { serial: 'TENT-002', brand: 'Coleman', model: '원터치 4P', purchasePrice: 720000 },
    { serial: 'TENT-003', brand: 'Old', model: '2P 세트', purchasePrice: 500000 },
  ];
  for (const a of assets) {
    await prisma.rentalAsset.upsert({
      where: { serial: a.serial },
      create: { serial: a.serial, brand: a.brand, model: a.model, purchasePrice: a.purchasePrice, lifespanCycles: 60, status: '가용' },
      update: {},
    });
  }

  // ── 샘플 회원 ───────────────────────────────────────────
  const members = [
    { email: 'minsu@example.com', phone: '010-0000-0001' },
    { email: 'seoyeon@example.com', phone: '010-0000-0002' },
  ];
  for (const m of members) {
    await prisma.member.upsert({
      where: { email: m.email },
      create: { email: m.email, phone: m.phone, passwordHash: await bcrypt.hash('test1234', 10), profile: { create: { familySize: 4, preferredRegion: '수도권' } } },
      update: {},
    });
  }

  console.log('✓ seed 완료(멱등)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
