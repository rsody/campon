#!/bin/sh
# API 컨테이너 진입점: 마이그레이션 적용(멱등) → 시드(멱등) → 기동.
set -e
cd /app/services/api

echo "[api] prisma migrate deploy"
./node_modules/.bin/prisma migrate deploy

echo "[api] seed (idempotent)"
./node_modules/.bin/ts-node --transpile-only prisma/seed.ts || echo "[api] seed skipped"

echo "[api] start :${API_PORT:-8100}"
exec node dist/main.js
