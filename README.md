# campon platform (monorepo)

초보 가족을 위한 캠핑 커머스 + 예약 플랫폼.

## 구성(예정)
- `docs/`        기획·운영 하네스(SSOT). 빌드의 기준 문서.
- `web/`         사용자 웹(현 정적 랜딩 → 예약·커머스로 확장)
- `apps/admin/`  운영 관리자 콘솔
- `apps/partner/`캠핑장 운영자 콘솔
- `services/api/`백엔드 API (DB·인증·예약·주문·정산·CS)
- `infra/`       docker-compose, 환경설정

## 인프라 전제
- 같은 VPS의 Caddy(host net, ~/caddy/Caddyfile) 뒤 서브도메인으로 노출. 80/443·기존 앱 무손상.
- 각 서비스는 127.0.0.1 포트 바인딩 → Caddy가 reverse_proxy.
