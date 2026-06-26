'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Reservations() {
  const [rows, setRows] = useState<any[]>([]);
  const [err, setErr] = useState('');
  useEffect(() => { api('/owner/reservations').then(setRows).catch((e) => setErr(e.message)); }, []);
  return (
    <>
      <h1>예약 확인</h1>
      <p className="sub">내 캠핑장 예약(고객 개인정보는 노출되지 않습니다 — 테넌트 격리).</p>
      {err && <div className="alert">{err}</div>}
      <div className="panel">
        <table>
          <thead><tr><th>사이트</th><th>체크인</th><th>체크아웃</th><th>금액</th><th>상태</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}><td>{r.siteName || '—'}</td><td>{String(r.checkIn).slice(0, 10)}</td><td>{String(r.checkOut).slice(0, 10)}</td><td>{r.totalKrw?.toLocaleString()}원</td><td><span className="pill res">{r.status}</span></td></tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="sub" style={{ padding: 20 }}>예약이 없습니다.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
