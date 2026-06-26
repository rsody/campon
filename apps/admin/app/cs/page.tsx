'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function CS() {
  const [rows, setRows] = useState<any[]>([]);
  const [err, setErr] = useState('');
  async function load() { setRows(await api('/admin/cs')); }
  useEffect(() => { load().catch((e) => setErr(e.message)); }, []);
  const next: Record<string, [string, string]> = {
    '신규': ['처리중', '처리 시작'], '처리중': ['해결', '해결'], '보류': ['처리중', '재개'],
  };
  async function setStatus(id: string, status: string) {
    setErr('');
    try { await api(`/admin/cs/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) }); await load(); }
    catch (e: any) { setErr(e.message); }
  }
  return (
    <>
      <h1>CS 티켓</h1>
      <p className="sub">신규→처리중→보류→해결 (운영어드민 §5.7)</p>
      {err && <div className="alert">{err}</div>}
      <div className="panel">
        <table>
          <thead><tr><th>분류</th><th>요약</th><th>예약</th><th>상태</th><th>액션</th></tr></thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id}>
                <td>{t.category || '—'}</td><td>{t.summary || '—'}</td><td>{t.reservationId?.slice(0, 8) || '—'}</td>
                <td><span className="pill">{t.status}</span></td>
                <td>{next[t.status] ? <button className="btn" onClick={() => setStatus(t.id, next[t.status][0])}>{next[t.status][1]}</button> : <span className="pill">완료</span>}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="sub" style={{ padding: 20 }}>CS 티켓이 없습니다.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
