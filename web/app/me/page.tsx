'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { RESERVATION_STATUS_GUIDE } from '@campon/shared';
import { api, hasToken, clearToken } from '../lib/api';

export default function MePage() {
  const [reservations, setReservations] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!hasToken()) { setLoggedIn(false); return; }
    setLoggedIn(true);
    api('/me/reservations').then(setReservations).catch((e) => setErr(e.message));
    api('/me/orders').then(setOrders).catch(() => {});
  }, []);

  async function pay(reservationId: string) {
    try {
      const intent = await api('/payments/intent', { method: 'POST', body: JSON.stringify({ kind: 'RESERVATION', refId: reservationId }) });
      await api('/webhooks/pg', { method: 'POST', body: JSON.stringify({ pgTxnId: intent.pgTxnId, status: 'captured', signature: intent.mockSignature }) });
      const list = await api('/me/reservations'); setReservations(list);
    } catch (e: any) { setErr(e.message); }
  }

  if (loggedIn === null) {
    return <section className="section"><div className="wrap"><p className="note">불러오는 중 …</p></div></section>;
  }
  if (!loggedIn) {
    return (
      <section className="section"><div className="wrap">
        <h2 className="section-title">내 예약</h2>
        <p className="section-sub">로그인이 필요합니다.</p>
        <Link href="/auth" className="btn btn-solid">로그인 →</Link>
      </div></section>
    );
  }

  return (
    <section className="section">
      <div className="wrap">
        <div className="me-head">
          <h2 className="section-title" style={{ margin: 0 }}>내 예약</h2>
          <button className="btn btn-line" onClick={() => { clearToken(); location.href = '/'; }}>로그아웃</button>
        </div>
        {err && <div className="alert">{err}</div>}
        <div className="card-list">
          {reservations.length === 0 && (
            <div className="empty">
              <p>아직 예약 내역이 없습니다.</p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <Link href="/booking" className="btn btn-solid">캠핑장 예약하기</Link>
                <Link href="/forest" className="btn btn-line">자연휴양림 빈자리 보기</Link>
              </div>
            </div>
          )}
          {reservations.map((r) => (
            <Link key={r.id} href={`/reservations/${r.id}`} className="row row-link">
              <div>
                <strong>{r.campground?.name || '캠핑장 추천 대기'}</strong>{' '}
                <span className="note">{String(r.checkIn).slice(0, 10)} ~ {String(r.checkOut).slice(0, 10)}</span><br />
                <span className="note">
                  {r.code ? <span className="mono">{r.code}</span> : null}
                  {r.code ? ' · ' : ''}{r.totalKrw?.toLocaleString()}원{r.setCode ? ` · ${r.setCode} 세트` : ''}
                </span><br />
                <span className="note status-guide">{RESERVATION_STATUS_GUIDE[r.status] || ''}</span>
              </div>
              <div className="row-actions">
                <span className={`pill status-${statusKey(r.status)}`}>{r.status}</span>
                {r.status === '확정' && (
                  <button className="btn btn-solid" onClick={(e) => { e.preventDefault(); pay(r.id); }}>결제하기</button>
                )}
                <span className="row-chevron" aria-hidden="true">›</span>
              </div>
            </Link>
          ))}
        </div>

        {orders.length > 0 && <>
          <h2 className="section-title" style={{ marginTop: 32 }}>내 주문(세트)</h2>
          <div className="card-list">
            {orders.map((o) => (
              <div key={o.id} className="row">
                <div><strong>{o.set?.name}</strong> <span className="note">{o.amountKrw?.toLocaleString()}원</span></div>
                <span className="pill">{o.status}</span>
              </div>
            ))}
          </div>
        </>}
      </div>
    </section>
  );
}

function statusKey(s: string) {
  if (s === '확정' || s === '결제완료') return 'ok';
  if (s === '취소') return 'cancel';
  return 'pending';
}
