// 테스트 환경변수. AppModule import 전에 적용되도록 jest setupFiles 에 등록.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  'postgresql://campon:campon@127.0.0.1:5433/campon_test?schema=public';
process.env.JWT_ACCESS_SECRET = 'test-access';
process.env.JWT_REFRESH_SECRET = 'test-refresh';
process.env.JWT_ACCESS_TTL = '900';
process.env.JWT_REFRESH_TTL = '1209600';
process.env.PG_WEBHOOK_SECRET = 'test-pg';
process.env.SEED_ADMIN_EMAIL = 'admin@campon.local';
process.env.SEED_ADMIN_PASSWORD = 'admin1234';
