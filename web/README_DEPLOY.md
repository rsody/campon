# 캠프온 홈페이지 — 배포 메모

정적 사이트(nginx) + Docker. 기존 Caddy 리버스 프록시 뒤에 서브도메인으로 연결.

## 구조
```
웹사이트/
  site/            # 정적 파일(index.html, styles.css)
  docker-compose.yml
```

## VPS 배치 위치
`~/campon/web/`  (docs는 `~/campon/docs/`)

## 실행
```bash
cd ~/campon/web
docker compose up -d
docker compose ps
curl -sI http://127.0.0.1:3005   # 200 확인
```
- 컨테이너는 **127.0.0.1:3005**에만 바인딩(외부 직접 노출 없음). Caddy가 localhost로 프록시.

## Caddy 연결 (campon.sody.co.kr)
`~/caddy/Caddyfile` 끝에 블록 추가:
```
campon.sody.co.kr {
	reverse_proxy localhost:3005
	encode zstd gzip
}
```
적용:
```bash
cp ~/caddy/Caddyfile ~/caddy/Caddyfile.bak.$(date +%F)   # 백업
docker exec caddy caddy validate --config /etc/caddy/Caddyfile   # 검증
docker exec caddy caddy reload --config /etc/caddy/Caddyfile     # 무중단 리로드
```
- DNS: `*.sody.co.kr`(또는 `campon`) A레코드가 VPS IP(84.247.153.52)를 가리켜야 인증서 자동 발급.

## 갱신(사이트 수정 후)
로컬에서 site/ 수정 → 재업로드:
```bash
# (Windows PowerShell)
tar -czf $env:TEMP\campon_web.tgz -C "...\캠핑 플랫폼 사업\웹사이트" site
scp $env:TEMP\campon_web.tgz sody_cloud@sody.co.kr:~/campon/
ssh sody_cloud@sody.co.kr "tar -xzf ~/campon/campon_web.tgz -C ~/campon/web && rm ~/campon/campon_web.tgz"
```
nginx는 볼륨 마운트라 재시작 불필요(파일 교체 즉시 반영).

## 메모
- 사진 자리는 중립 면(plane)으로 비워둠 — 실제 제품/캠핑장 사진으로 교체 예정.
- 사전신청 폼은 아직 동작 안 함(action="#"). 백엔드/구글폼/메일 연동 필요.
