/** 캠핑 박(night) 단위 날짜 목록: [checkIn, checkOut) 자정 기준. */
export function nightsBetween(checkIn: Date, checkOut: Date): Date[] {
  const out: Date[] = [];
  const d = atMidnight(checkIn);
  const end = atMidnight(checkOut);
  while (d < end) {
    out.push(new Date(d));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  // 당일치기 등 동일 날짜면 최소 1박 처리
  if (out.length === 0) out.push(atMidnight(checkIn));
  return out;
}

export function atMidnight(date: Date): Date {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}
