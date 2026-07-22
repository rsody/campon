-- 사람이 읽는 예약번호(CP-YYYYMMDD-XXXX). 기존 행은 NULL(유니크는 다중 NULL 허용).
ALTER TABLE "Reservation" ADD COLUMN "code" TEXT;
CREATE UNIQUE INDEX "Reservation_code_key" ON "Reservation"("code");
