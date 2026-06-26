# campon platform (monorepo)

초보 가족을 위한 캠핑 커머스 + 예약 플랫폼. 사용자 웹 · 운영 어드민 · 캠핑장 운영자 콘솔 +
백엔드 API + PostgreSQL을 한 저장소에 구성한다. 기획·정책의 기준(SSOT)은 `docs/`.

## 구성

| 경로 | 역할 | 포트(127.0.0.1) | 스택 |
|---|---|---|---|
| `services/api/` | Core API (회원·예약·결제·렌탈·정산·CS) | 8100 | NestJS + Prisma |
| `web/` | 사용자 웹(랜딩·세트구매·예약·사전신청) | 3005 | Next.js |
| `apps/admin/` | 운영 어드민(대시보드·예약·물류·정산·CS) | 3006 | Next.js |
| `apps/partner/` | 캠핑장 운영자 콘솔(빈자리·예약·정산) | 3007 | Next.js |
| `packages/shared/` | 상태기계 enum·전이표·정책 단일 정의 | — | TypeScript |
| `infra/` | docker-compose, .env, smoke, Caddy/배포 제안 | — | Docker |
| `docs/` | 기획·운영 하네스(SSOT) + 시뮬 리포트 | — | — |

DB(5433)·Redis(6380)도 `127.0.0.1`에만 바인딩. **80/443·기존 Caddy/컨테이너 무손상**(새
Caddy 블록은 `infra/caddy/`에 '제안'으로만 제공).

## 빠른 시작 (Docker, 권장)

```bash
cp infra/.env.example infra/.env        # 비밀번호/JWT 시크릿 채우기

# 빌드 산출물 준비(이미지는 prebuild 결과를 사용 → 폐쇄망에서도 안정)
corepack enable && pnpm install
pnpm --filter @campon/shared build
pnpm --filter @campon/api prisma:generate && pnpm --filter @campon/api build
for a in web admin partner; do NEXT_PUBLIC_API_BASE=http://localhost:8100/api/v1 pnpm --filter @campon/$a build; done

# 전체 기동(postgres+redis+api+web+admin+partner)
docker compose -f infra/docker-compose.yml up -d --build
docker compose -f infra/docker-compose.yml ps      # 6개 서비스 healthy
bash infra/smoke.sh                                 # 스모크 green
```
- 사용자 웹 http://localhost:3005 · 어드민 http://localhost:3006 · 파트너 http://localhost:3007
- API 문서(OpenAPI) http://localhost:8100/api/v1/docs
- 시드 계정: 어드민 `admin@campon.local / admin1234`, 파트너 `owner@campon.local / owner1234`
- 종료: `docker compose -f infra/docker-compose.yml down` (데이터 보존: 볼륨 `campon-pgdata`)

## 검증 (안정화)

```bash
# 통합테스트(가입→예약→확정→결제(mock)→정산 승인, RBAC, 테넌트, 멱등성)
pnpm --filter @campon/api test

# 1년 운영 시뮬레이터 → 무결성 4종(정합/더블부킹0/상태위반0/잔액정합) + 리포트 출력
pnpm --filter @campon/api simulate    # 결과: docs/자산/시뮬레이션리포트_<날짜>.md
```
> 위 두 명령은 `DATABASE_URL`이 필요하다. Docker 기동 중이면
> `export DATABASE_URL=postgresql://campon:campon@127.0.0.1:5433/campon?schema=public`.

## 아키텍처 요점 (SSOT: `docs/하네스/ARCH_백엔드_시스템.md`)

- **모놀리식 Core API** + 채널별 라우트(BFF): 소비자 `/api/v1/*`, 어드민 `/admin/*`,
  파트너 `/owner/*`, 웹훅 `/webhooks/*`.
- **인증/인가**: 자체 JWT(Access+Refresh), RBAC(`customer/operator/cs/logistics/admin/owner`),
  파트너 테넌트 격리.
- **멱등성**: 결제·예약 쓰기에 `Idempotency-Key`.
- **더블부킹 0**: 가용성 슬롯 `(siteId,date)` 유니크 + 직렬화 트랜잭션 홀드.
- **상태기계**: 예약(9)·렌탈자산(7)·정산(4)·CS(4) 전이표를 `@campon/shared`에서 강제.
- **외부연동 mock**: 공공API(고캠핑)·기상청·PG·SMS는 본 빌드에서 모의. 실연동은 코드 내 `TODO`.

## 배포 (VPS)

`infra/scripts/deploy.md` 참고. 요약: 코드 배치 → `.env` → prebuild → `docker compose up -d` →
`infra/scripts/caddy-apply.sh`(백업→validate→reload, 실패 시 자동 롤백) → 서브도메인 브라우저 검증.

## 미해결/주의 (법무·정책 확정 필요)

- 취소/환불율·보증금·예약 수수료는 `docs/템플릿/이용약관…` 예시값 기반 — 코드에 `TODO(LEGAL/FIN)`.
- 개인정보: 최소수집·민감정보 미수집 원칙 적용. 위치 연속추적·정기결제 환불은 법무 확정 전 보류.
