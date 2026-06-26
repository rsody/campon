'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Settlements() {
  const [rows, setRows] = useState<any[]>([]);
  const [err, setErr] = useState('');
  useEffect(() => { api('/owner/settlements').then(setRows).catch((e) => setErr(e.message)); }, []);
  return (
    <>
      <h1>정산 조회</h1>
      <p className="sub">내 캠핑장 정산 내역(거래액·수수료·지급액).</p>
      {err && <div className="alert">{err}</div>}
      <div className="panel">
        <table>
          <thead><tr><th>기간</th><th>거래액</th><th>수수료</th><th>지급액</th><th>상태</th></tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}><td>{String(s.periodStart).slice(0, 10)}~{String(s.periodEnd).slice(5, 10)}</td><td>{s.grossKrw.toLocaleString()}</td><td>{s.commissionKrw.toLocaleString()}</td><td>{s.payoutKrw.toLocaleString()}</td><td><span className="pill">{s.status}</span></td></tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="sub" style={{ padding: 20 }}>정산 내역이 없습니다.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
