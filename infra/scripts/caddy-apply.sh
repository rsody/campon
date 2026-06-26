#!/usr/bin/env bash
# Caddy 블록 적용(제안 스크립트, 수동 실행 전용). 기존 Caddyfile 무손상 절차:
# 백업 → snippet 추가 → validate → 무중단 reload. 검증 실패 시 자동 롤백.
#
# 사용:  bash infra/scripts/caddy-apply.sh
# 전제:  VPS에서 Caddy가 컨테이너(이름 caddy)로 host net 구동, ~/caddy/Caddyfile 사용.
set -euo pipefail

CADDYFILE="${CADDYFILE:-$HOME/caddy/Caddyfile}"
SNIPPET="$(dirname "$0")/../caddy/campon.Caddyfile.snippet"
STAMP="$(date +%F_%H%M%S)"
BACKUP="${CADDYFILE}.bak.${STAMP}"

[ -f "$CADDYFILE" ] || { echo "Caddyfile 없음: $CADDYFILE"; exit 1; }
[ -f "$SNIPPET" ] || { echo "snippet 없음: $SNIPPET"; exit 1; }

echo "1) 백업: $BACKUP"
cp "$CADDYFILE" "$BACKUP"

if grep -q "admin.campon.sody.co.kr" "$CADDYFILE"; then
  echo "이미 campon 블록이 존재합니다. 중복 추가하지 않습니다."
  exit 0
fi

echo "2) snippet 추가"
{ echo ""; echo "# --- campon (added ${STAMP}) ---"; cat "$SNIPPET"; } >> "$CADDYFILE"

echo "3) validate"
if ! docker exec caddy caddy validate --config /etc/caddy/Caddyfile; then
  echo "검증 실패 → 롤백"
  cp "$BACKUP" "$CADDYFILE"
  exit 1
fi

echo "4) 무중단 reload"
docker exec caddy caddy reload --config /etc/caddy/Caddyfile
echo "✅ 적용 완료. 롤백하려면: cp $BACKUP $CADDYFILE && docker exec caddy caddy reload --config /etc/caddy/Caddyfile"
