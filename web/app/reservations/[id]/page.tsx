'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { RESERVATION_STATUS_GUIDE, MEMBER_CANCELLABLE_STATUSES } from '@campon/shared';
import { api, hasToken } from '../../lib/api';

export default function ReservationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [r, setR] = useState<any>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'need-login' | 'error'>('loading');
  const [err, setErr] = useState('');
  const [canceling, setCanceling] = useState(false);

  async function load() {
    if (!hasToken()) { setState('need-login'); return; }
    try {
      const data = await api(`/reservations/${id}`);
      setR(data); setState('ready');
    } catch (e: any) {
      setErr(e.message || '예약을 불러오지 못했습니다.'); setState('error');
    }
  }
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function cancel() {
    if (!confirm('이 예약을 취소하시겠어요? 되돌릴 수 없습니다.')) return;
    setCanceling(true); setErr('');
    try {
      const updated = await api(`/reservations/${id}/cancel`, { method: 'POST', body: JSON.stringify({}) });
      setR(updated);
    } catch (e: any) {
      setErr(e.message || '취소에 실패했습니다.');
    } finally {
      setCanceling(false);
    }
  }

  if (state === 'loading') return <Shell><p className="note">불러오는 중 …</p></Shell>;
  if (state === 'need-login') return (
    <Shell><p className="section-sub">로그인이 필요합니다.</p><Link href="/auth" className="btn btn-solid">로그인 →</Link></Shell>
  );
  if (state === 'error') return (
    <Shell><div className="alert">{err}</div><Link href="/me" className="link-accent">내 예약으로 →</Link></Shell>
  );

  const isNew = r.status === '신규';
  const cancellable = MEMBER_CANCELLABLE_STATUSES.includes(r.status) && r.status !== '취소';
  const guide = RESERVATION_STATUS_GUIDE[r.status] || '';

  return (
    <Shell>
      <div className={`confirm-hero ${isNew ? 'is-new' : ''}`}>
        <span className="confirm-check">{r.status === '취소' ? '✕' : '✓'}</span>
        <div>
          <h2 className="section-title" style={{ margin: 0 }}>
            {r.status === '취소' ? '취소된 예약입니다' : '예약이 접수되었습니다'}
          </h2>
          <p className="confirm-code">예약번호 <b>{r.code || r.id.slice(0, 8)}</b></p>
        </div>
      </div>

      <div className="confirm-status">
        <span className={`pill status-${statusKey(r.status)}`}>{r.status}</span>
        <span className="note">{guide}</span>
      </div>

      <div className="confirm-card">
        <Row k="캠핑장" v={r.campground?.name || '운영자 추천 대기'} />
        <Row k="사이트" v={r.site?.name || '미지정'} />
        <Row k="일정" v={`${String(r.checkIn).slice(0, 10)} ~ ${String(r.checkOut).slice(0, 10)}`} />
        <div className="ps-line" />
        {r.setCode && <Row k={`캠핑 세트 (${r.setCode})`} v={`${(r.rentalKrw || 0).toLocaleString()}원`} />}
        <Row k="예약 수수료" v={`${(r.feeKrw || 0).toLocaleString()}원`} />
        <div className="ps-line" />
        <Row k="결제 예정 금액" v={`${(r.totalKrw || 0).toLocaleString()}원`} total />
      </div>

      {err && <div className="alert">{err}</div>}

      <div className="confirm-actions">
        <Link href="/me" className="btn btn-solid">내 예약 보기</Link>
        <Link href="/booking" className="btn btn-line">다른 예약 하기</Link>
        {cancellable && (
          <button className="btn btn-line btn-danger" onClick={cancel} disabled={canceling}>
            {canceling ? '취소 중 …' : '예약 취소'}
          </button>
        )}
      </div>

      <p className="note" style={{ marginTop: 18 }}>
        접수 확인 안내를 등록하신 연락처로 보내드립니다. 결제는 자리가 <b>확정</b>된 뒤 안내됩니다.
      </p>
    </Shell>
  );
}

function statusKey(s: string) {
  if (s === '확정' || s === '결제완료') return 'ok';
  if (s === '취소') return 'cancel';
  return 'pending';
}

function Row({ k, v, total }: { k: string; v: string; total?: boolean }) {
  return <div className={`ps-row ${total ? 'ps-total' : ''}`}><span>{k}</span><span>{v}</span></div>;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section className="section">
      <div className="wrap" style={{ maxWidth: 620 }}>{children}</div>
    </section>
  );
}
