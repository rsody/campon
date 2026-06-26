'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Settlements() {
  const [rows, setRows] = useState<any[]>([]);
  const [err, setErr] = useState('');
  const [period, setPeriod] = useState({ periodStart: '2026-07-01', periodEnd: '2026-07-31' });
  async function load() { setRows(await api('/admin/settlements')); }
  useEffect(() => { load().catch((e) => setErr(e.message)); }, []);

  async function run(fn: () => Promise<any>) { setErr(''); try { await fn(); await load(); } catch (e: any) { setErr(e.message); } }
  const next: Record<string, [string, string]> = {
    '집계': ['review', '검토'], '검토': ['submit', '승인요청'], '승인대기': ['approve', '승인(지급)'],
  };

  return (
    <>
      <h1>정산</h1>
      <p className="sub">집계→검토→승인대기→지급완료. 승인은 슈퍼관리자 HITL (운영어드민 §5.6)</p>
      {err && <div className="alert">{err}</div>}
      <div className="bar">
        <input type="date" value={period.periodStart} onChange={(e) => setPeriod({ ...period, periodStart: e.target.value })} />
        <input type="date" value={period.periodEnd} onChange={(e) => setPeriod({ ...period, periodEnd: e.target.value })} />
        <button className="btn btn-solid" onClick={() => run(() => api('/admin/settlements/aggregate', { method: 'POST', body: JSON.stringify(period) }))}>기간 집계</button>
      </div>
      <div className="panel">
        <table>
          <thead><tr><th>상대</th><th>기간</th><th>거래액</th><th>수수료</th><th>지급액</th><th>상태</th><th>액션</th></tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <td>{s.counterparty || s.type}</td>
                <td>{String(s.periodStart).slice(0, 10)}~{String(s.periodEnd).slice(5, 10)}</td>
                <td>{s.grossKrw.toLocaleString()}</td>
                <td>{s.commissionKrw.toLocaleString()}</td>
                <td>{s.payoutKrw.toLocaleString()}</td>
                <td><span className="pill">{s.status}</span></td>
                <td>{next[s.status] ? <button className="btn btn-solid" onClick={() => run(() => api(`/admin/settlements/${s.id}/${next[s.status][0]}`, { method: 'POST' }))}>{next[s.status][1]}</button> : <span className="pill">완료</span>}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="sub" style={{ padding: 20 }}>정산 내역이 없습니다. 기간 집계를 실행하세요.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
