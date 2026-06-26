'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, hasToken } from '../lib/api';

export default function BookingPage() {
  const [campgrounds, setCampgrounds] = useState<any[]>([]);
  const [sets, setSets] = useState<any[]>([]);
  const [campgroundId, setCampgroundId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [checkIn, setCheckIn] = useState('2026-07-04');
  const [checkOut, setCheckOut] = useState('2026-07-05');
  const [setCode, setSetCode] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    api('/campgrounds').then(setCampgrounds).catch(() => {});
    api('/sets').then(setSets).catch(() => {});
  }, []);

  const sites = campgrounds.find((c) => c.id === campgroundId)?.sites || [];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(''); setErr('');
    if (!hasToken()) { setErr('예약하려면 먼저 로그인하세요.'); return; }
    try {
      const body: any = { checkIn, checkOut };
      if (campgroundId) body.campgroundId = campgroundId;
      if (siteId) body.siteId = siteId;
      if (setCode) body.setCode = setCode;
      const r = await api('/reservations', {
        method: 'POST',
        headers: { 'Idempotency-Key': `web-${Date.now()}` },
        body: JSON.stringify(body),
      });
      setMsg(`예약 접수 완료(상태: ${r.status}). 운영자가 자리를 확인한 뒤 결제 안내를 드립니다. 예약번호 ${r.id.slice(0, 8)}`);
    } catch (e: any) { setErr(e.message); }
  }

  return (
    <section className="section">
      <div className="wrap" style={{ maxWidth: 560 }}>
        <h2 className="section-title">캠핑장 예약</h2>
        <p className="section-sub">원하는 날짜와 캠핑장을 알려주시면 자리를 확인해 드립니다. 세트를 함께 신청할 수 있습니다.</p>
        {err && <div className="alert">{err} {!hasToken() && <Link href="/auth" style={{ color: 'var(--accent)' }}>로그인 →</Link>}</div>}
        {msg && <div className="alert ok">{msg}</div>}
        <form onSubmit={submit}>
          <label className="field">캠핑장
            <select value={campgroundId} onChange={(e) => { setCampgroundId(e.target.value); setSiteId(''); }}>
              <option value="">— 추천받기(미선택) —</option>
              {campgrounds.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.region})</option>)}
            </select>
          </label>
          {sites.length > 0 && (
            <label className="field">사이트
              <select value={siteId} onChange={(e) => setSiteId(e.target.value)}>
                <option value="">— 미선택 —</option>
                {sites.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          )}
          <div className="grid2">
            <label className="field">체크인<input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} required /></label>
            <label className="field">체크아웃<input type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} required /></label>
          </div>
          <label className="field">캠핑 세트(선택)
            <select value={setCode} onChange={(e) => setSetCode(e.target.value)}>
              <option value="">— 없음 —</option>
              {sets.map((s) => <option key={s.code} value={s.code}>{s.name} · {s.priceKrw.toLocaleString()}원</option>)}
            </select>
          </label>
          <button className="btn btn-solid full" type="submit">예약 신청</button>
        </form>
      </div>
    </section>
  );
}
