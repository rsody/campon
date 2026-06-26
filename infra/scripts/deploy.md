# campon VPS 배포 런북 (제안)

> 이 세션은 일회성 클라우드 컨테이너에서 빌드/검증만 수행했다. 실제 VPS(`~/campon`)
> 배포와 서브도메인 브라우저 검증은 아래 절차로 진행한다. **80/443·기존 Caddy/컨테이너 무손상.**

## 0. 전제
- VPS에 Docker/Compose, Caddy(host net, `~/caddy/Caddyfile`) 구동 중.
- 와일드카드 DNS `*.campon.sody.co.kr`(또는 `*.sody.co.kr`) → VPS IP.

## 1. 코드 배치
```bash
cd ~/campon && git pull origin <branch>      # 또는 최초 clone
cp infra/.env.example infra/.env             # 비밀번호/JWT 시크릿 채우기(필수)
```

## 2. 빌드 산출물 준비(호스트)
이미지는 prebuild 산출물을 사용한다. VPS에서 한 번:
```bash
corepack enable && pnpm install
pnpm --filter @campon/shared build
pnpm --filter @campon/api prisma:generate && pnpm --filter @campon/api build
NEXT_PUBLIC_API_BASE=http://localhost:8100/api/v1 pnpm --filter @campon/web build
NEXT_PUBLIC_API_BASE=http://localhost:8100/api/v1 pnpm --filter @campon/admin build
NEXT_PUBLIC_API_BASE=http://localhost:8100/api/v1 pnpm --filter @campon/partner build
```
> 외부 노출 도메인을 쓰려면 각 웹 빌드의 `NEXT_PUBLIC_API_BASE`를
> `https://api.campon.sody.co.kr/api/v1` 등으로 바꿔 빌드(클라이언트 번들에 인라인됨).

## 3. 기동
```bash
docker compose -f infra/docker-compose.yml up -d --build
docker compose -f infra/docker-compose.yml ps     # 6개 서비스 healthy 확인
bash infra/smoke.sh                                # 스모크 green
```
- 전 서비스 `127.0.0.1`에만 바인딩 → 외부 직접 노출 없음.

## 4. Caddy 연결(제안 → 적용)
```bash
bash infra/scripts/caddy-apply.sh    # 백업→validate→reload, 실패 시 자동 롤백
```
적용 후 브라우저 검증:
- https://campon.sody.co.kr (사용자)
- https://admin.campon.sody.co.kr (어드민, admin@campon.local)
- https://partner.campon.sody.co.kr (파트너, owner@campon.local)

## 5. 운영 메모
- 백업: `campon-pgdata` 볼륨 정기 `pg_dump`. 컨테이너 `restart: unless-stopped`.
- 로깅: 각 컨테이너 stdout → `docker compose logs`. 운영시 중앙 수집 권장(TODO).
- 시뮬레이션 재실행: `docker compose exec api ./node_modules/.bin/ts-node --transpile-only scripts/simulate.ts`.
- 실연동 TODO: 실제 PG(토스페이먼츠 등)·SMS(알리고/Kakao)·고캠핑/기상청 공공API.
