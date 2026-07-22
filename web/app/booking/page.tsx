'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { RESERVATION_FEE_KRW } from '@campon/shared';
import { api, hasToken } from '../lib/api';

function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function addDays(base: string, n: number) {
  const d = new Date(base + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return ymd(d);
}
function nights(a: string, b: string) {
  const ms = new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime();
  return Math.max(0, Math.round(ms / 86_400_000));
}

export default function BookingPage() {
  const router = useRouter();
  const [campgrounds, setCampgrounds] = useState<any[]>([]);
  const [sets, setSets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [authed, setAuthed] = useState(true); // 초기 렌더 플리커 방지, 마운트 후 확정

  const [campgroundId, setCampgroundId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [setCode, setSetCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const idemKey = useRef<string>(''); // 제출 1건당 고정(재시도 시 중복 예약 방지)

  const today = ymd(new Date());

  useEffect(() => {
    setAuthed(hasToken());
    // 기본 체크인: 다가오는 금요일(1박)
    const now = new Date();
    const toFri = ((5 - now.getDay()) + 7) % 7 || 7;
    const ci = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + toFri));
    setCheckIn(ci);
    setCheckOut(addDays(ci, 1));
    Promise.all([
      api('/campgrounds').then(setCampgrounds).catch(() => {}),
      api('/sets').then(setSets).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  // 체크인 변경 시 체크아웃이 이전이면 자동 보정
  useEffect(() => {
    if (checkIn && checkOut && nights(checkIn, checkOut) < 1) setCheckOut(addDays(checkIn, 1));
  }, [checkIn]); // eslint-disable-line react-hooks/exhaustive-deps

  const cg = campgrounds.find((c) => c.id === campgroundId);
  const sites = cg?.sites || [];
  const selectedSet = sets.find((s) => s.code === setCode);
  const rentalKrw = selectedSet?.priceKrw ?? 0;
  const totalKrw = rentalKrw + RESERVATION_FEE_KRW;
  const nightCount = checkIn && checkOut ? nights(checkIn, checkOut) : 0;
  const datesValid = !!checkIn && !!checkOut && checkIn >= today && nightCount >= 1;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return; // 중복 제출 가드
    setErr('');
    if (!hasToken()) { setErr('예약하려면 먼저 로그인해 주세요.'); setAuthed(false); return; }
    if (!datesValid) { setErr('체크인은 오늘 이후, 체크아웃은 그 다음 날 이후로 선택해 주세요.'); return; }

    if (!idemKey.current) idemKey.current = `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setBusy(true);
    try {
      const body: any = { checkIn, checkOut };
      if (campgroundId) body.campgroundId = campgroundId;
      if (siteId) body.siteId = siteId;
      if (setCode) body.setCode = setCode;
      const r = await api('/reservations', {
        method: 'POST',
        headers: { 'Idempotency-Key': idemKey.current },
        body: JSON.stringify(body),
      });
      // 성공 → 예약 완료(상세) 페이지로 이동
      router.push(`/reservations/${r.id}`);
    } catch (e: any) {
      setErr(e.message || '예약 접수에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      idemKey.current = ''; // 실패 시 키 재발급 허용
      setBusy(false);
    }
  }

  return (
    <section className="section">
      <div className="wrap booking-layout">
        <div>
          <h2 className="section-title">캠핑장 예약</h2>
          <p className="section-sub">원하는 날짜와 캠핑장을 알려주시면 자리를 확인해 드립니다. 세트를 함께 신청할 수 있습니다.</p>

          {!authed && (
            <div className="alert">
              예약하려면 먼저 로그인해 주세요. <Link href="/auth" className="link-accent">로그인 →</Link>
            </div>
          )}
          {err && <div className="alert">{err}</div>}

          <form onSubmit={submit}>
            <label className="field">캠핑장
              <select value={campgroundId} disabled={busy}
                onChange={(e) => { setCampgroundId(e.target.value); setSiteId(''); }}>
                <option value="">캠핑장을 선택하세요 (미정 시 운영자 추천)</option>
                {campgrounds.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.region})</option>)}
              </select>
              {loading && <span className="hint">캠핑장 정보를 불러오는 중 …</span>}
            </label>
            {sites.length > 0 && (
              <label className="field">사이트
                <select value={siteId} onChange={(e) => setSiteId(e.target.value)} disabled={busy}>
                  <option value="">사이트를 선택하세요</option>
                  {sites.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
            )}
            <div className="grid2">
              <label className="field">체크인
                <input type="date" value={checkIn} min={today} disabled={busy}
                  onChange={(e) => setCheckIn(e.target.value)} required />
              </label>
              <label className="field">체크아웃
                <input type="date" value={checkOut} min={checkIn ? addDays(checkIn, 1) : today} disabled={busy}
                  onChange={(e) => setCheckOut(e.target.value)} required />
              </label>
            </div>
            <label className="field">캠핑 세트 <span className="note">(선택)</span>
              <select value={setCode} onChange={(e) => setSetCode(e.target.value)} disabled={busy}>
                <option value="">세트 없이 예약만</option>
                {sets.map((s) => <option key={s.code} value={s.code}>{s.name} · {s.priceKrw.toLocaleString()}원</option>)}
              </select>
            </label>
            <button className="btn btn-solid full" type="submit" disabled={busy || !datesValid}>
              {busy ? '접수 중 …' : '예약 신청'}
            </button>
          </form>
        </div>

        {/* 제출 전 가격 요약 — 예약 후에야 알던 총액을 미리 투명하게 */}
        <aside className="price-summary">
          <h3>예약 요약</h3>
          <div className="ps-row"><span>일정</span><span>{checkIn && checkOut ? `${checkIn} ~ ${checkOut} · ${nightCount}박` : '날짜 선택'}</span></div>
          <div className="ps-row"><span>캠핑장</span><span>{cg ? cg.name : '운영자 추천'}</span></div>
          <div className="ps-line" />
          <div className="ps-row"><span>캠핑 세트</span><span>{selectedSet ? `${rentalKrw.toLocaleString()}원` : '미선택'}</span></div>
          <div className="ps-row"><span>예약 수수료</span><span>{RESERVATION_FEE_KRW.toLocaleString()}원</span></div>
          <div className="ps-line" />
          <div className="ps-row ps-total"><span>결제 예정 금액</span><span>{totalKrw.toLocaleString()}원</span></div>
          <p className="note ps-note">
            지금은 결제되지 않습니다. 운영자가 자리를 확인해 <b>확정</b>되면 위 금액으로 결제 안내를 드립니다.
          </p>
        </aside>
      </div>
    </section>
  );
}
