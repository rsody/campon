# campon 단일 런타임 이미지 — api + 3개 웹 공용.
# 빌드 산출물(dist, .next, node_modules, prisma client)은 호스트에서 미리 빌드되어
# 컨텍스트에 포함된다(인-이미지 설치/빌드 없음 → 폐쇄망/프록시 환경에서 안정).
# 베이스는 Docker Hub CDN 차단 우회를 위해 Google 미러를 사용.
FROM mirror.gcr.io/library/node:20-bookworm

WORKDIR /app
ENV NODE_ENV=production

# 레포 전체(빌드 산출물 포함) 복사. .dockerignore 로 .git/.env 등 제외.
COPY . .

# api 8100 / web 3005 / admin 3006 / partner 3007
EXPOSE 8100 3005 3006 3007

# 기본 명령은 api. 각 서비스는 compose 에서 command/working_dir 로 override.
CMD ["sh", "infra/api-entrypoint.sh"]
