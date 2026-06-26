#!/usr/bin/env bash
# 스모크테스트: 기동된 스택의 핵심 표면 검증. 모두 통과해야 한다.
set -euo pipefail
API=${API:-http://127.0.0.1:8100/api/v1}
fail() { echo "❌ SMOKE FAIL: $1"; exit 1; }
code() { curl -s -o /dev/null -w '%{http_code}' "$1"; }

echo "== 1) API 헬스 =="
curl -sf "$API/health" | grep -q '"status":"ok"' || fail "api health"; echo "✓ api health ok"

echo "== 2) 카탈로그 =="
curl -sf "$API/sets" | grep -q ENTRY || fail "sets"; echo "✓ sets 3종"
curl -sf "$API/campgrounds" | grep -q '자라섬' || fail "campgrounds"; echo "✓ campgrounds 시드"

echo "== 3) 웹 3종 =="
[ "$(code http://127.0.0.1:3005/)" = 200 ] || fail "web 3005"; echo "✓ 사용자 웹 3005"
[ "$(code http://127.0.0.1:3006/login)" = 200 ] || fail "admin 3006"; echo "✓ 어드민 3006"
[ "$(code http://127.0.0.1:3007/login)" = 200 ] || fail "partner 3007"; echo "✓ 파트너 3007"

echo "== 4) 가입→예약 라운드트립 =="
EMAIL="smoke_$(date +%s)@test.local"
TOKEN=$(curl -s -X POST "$API/auth/register" -H 'content-type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"pw1234\"}" \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).accessToken||"")}catch{console.log("")}})')
[ -n "$TOKEN" ] || fail "register token"; echo "✓ 회원가입/토큰"
RES=$(curl -s -X POST "$API/reservations" -H 'content-type: application/json' \
  -H "authorization: Bearer $TOKEN" -H 'idempotency-key: smoke-1' \
  -d '{"checkIn":"2026-09-05","checkOut":"2026-09-06","setCode":"STANDARD"}')
echo "$RES" | grep -q '"status":"신규"' || fail "reservation: $RES"; echo "✓ 예약 생성(신규)"

echo "== 5) 어드민 RBAC =="
[ "$(code "$API/admin/dashboard")" = 401 ] || fail "admin auth guard"; echo "✓ 미인증 어드민 401"

echo "=== ✅ SMOKE PASS ==="
