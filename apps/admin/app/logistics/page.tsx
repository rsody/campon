'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

const STEP: Record<string, [string, string]> = {
  '예약배정': ['dispatch', '배송 출고'],
  '배송중': ['in-use', '사용 시작'],
  '사용중': ['return', '회수 시작'],
  '회수중': ['inspect', '점검/세탁'],
  '점검세탁': ['inspect-done', '점검 완료'],
};

export default function Logistics() {
  const [rows, setRows] = useState<any[]>([]);
  const [err, setErr] = useState('');
  async function load() { setRows(await api('/admin/logistics')); }
  useEffect(() => { load().catch((e) => setErr(e.message)); }, []);

  async function advance(o: any) {
    const step = STEP[o.status]; if (!step) return;
    setErr('');
    try {
      const body = step[0] === 'inspect' ? { conditionGrade: 'A' } : undefined;
      await api(`/admin/logistics/${o.id}/${step[0]}`, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
      await load();
    } catch (e: any) { setErr(e.message); }
  }

  return (
    <>
      <h1>물류 보드</h1>
      <p className="sub">배송→사용→회수→점검 칸반 (운영어드민 §5.5)</p>
      {err && <div className="alert">{err}</div>}
      <div className="panel">
        <table>
          <thead><tr><th>오더</th><th>예약</th><th>자산</th><th>반납예정</th><th>상태</th><th>다음 단계</th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td>{o.id.slice(0, 8)}</td>
                <td>{o.reservationId?.slice(0, 8)}</td>
                <td>{(o.assets || []).map((a: any) => a.asset?.serial).join(', ') || '—'}</td>
                <td>{o.returnDueDate ? String(o.returnDueDate).slice(5, 10) : '—'}</td>
                <td><span className="pill">{o.status}</span></td>
                <td>{STEP[o.status] ? <button className="btn" onClick={() => advance(o)}>{STEP[o.status][1]}</button> : <span className="pill">완료</span>}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="sub" style={{ padding: 20 }}>렌탈 오더가 없습니다(결제완료 시 자동 생성).</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
