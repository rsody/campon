'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Reservations() {
  const [rows, setRows] = useState<any[]>([]);
  const [cgs, setCgs] = useState<any[]>([]);
  const [sel, setSel] = useState<Record<string, { campgroundId: string; siteId: string }>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');

  async function load() {
    setRows(await api('/admin/reservations'));
  }
  useEffect(() => { load().catch((e) => setErr(e.message)); api('/campgrounds').then(setCgs).catch(() => {}); }, []);

  async function act(id: string, fn: () => Promise<any>) {
    setErr(''); setBusy(id);
    try { await fn(); await load(); } catch (e: any) { setErr(e.message); } finally { setBusy(''); }
  }

  const post = (id: string, sub: string, body?: any) =>
    () => api(`/admin/reservations/${id}/${sub}`, { method: 'POST', body: body ? JSON.stringify(body) : undefined });

  function Action({ r }: { r: any }) {
    const id = r.id;
    switch (r.status) {
      case '신규':
        return <button className="btn" onClick={() => act(id, post(id, 'candidates', { candidates: cgs.flatMap((c: any) => (c.sites || []).slice(0, 1).map((s: any) => ({ campgroundId: c.id, siteId: s.id }))).slice(0, 3) }))}>후보생성</button>;
      case '후보생성':
        return <button className="btn" onClick={() => act(id, post(id, 'send'))}>고객발송</button>;
      case '후보발송': {
        const cur = sel[id] || { campgroundId: '', siteId: '' };
        const sites = cgs.find((c) => c.id === cur.campgroundId)?.sites || [];
        return (
          <div className="actions">
            <select value={cur.campgroundId} onChange={(e) => setSel({ ...sel, [id]: { campgroundId: e.target.value, siteId: '' } })}>
              <option value="">캠핑장</option>{cgs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={cur.siteId} onChange={(e) => setSel({ ...sel, [id]: { ...cur, siteId: e.target.value } })}>
              <option value="">사이트</option>{sites.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <button className="btn" disabled={!cur.siteId} onClick={() => act(id, post(id, 'select', cur))}>고객선택</button>
          </div>
        );
      }
      case '고객선택':
        return <button className="btn" onClick={() => act(id, async () => { const r2 = await api(`/admin/reservations/${id}/secure`, { method: 'POST' }); if (!r2.secured) setErr(`자리확보 실패(폴백): ${r2.reason || ''}`); })}>자리확보</button>;
      case '자리확보중':
        return <button className="btn btn-solid" onClick={() => act(id, post(id, 'confirm'))}>예약확정</button>;
      case '확정':
        return <span className="pill">고객 결제 대기</span>;
      case '결제완료':
        return <button className="btn" onClick={() => act(id, post(id, 'start'))}>캠핑 시작</button>;
      case '진행':
        return <button className="btn" onClick={() => act(id, post(id, 'complete'))}>완료처리</button>;
      default:
        return <span className="pill">{r.status}</span>;
    }
  }

  return (
    <>
      <h1>예약 워크플로우</h1>
      <p className="sub">신규→후보→발송→고객선택→자리확보→확정→결제→진행→완료 (운영어드민 §5.3)</p>
      {err && <div className="alert">{err}</div>}
      <div className="panel">
        <table>
          <thead><tr><th>고객</th><th>캠핑장/사이트</th><th>일정</th><th>금액</th><th>상태</th><th>액션</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} style={busy === r.id ? { opacity: 0.5 } : {}}>
                <td>{r.member?.email || '—'}</td>
                <td>{r.campground?.name || '—'}{r.site ? ` / ${r.site.name}` : ''}</td>
                <td>{String(r.checkIn).slice(5, 10)}~{String(r.checkOut).slice(5, 10)}</td>
                <td>{r.totalKrw?.toLocaleString()}원</td>
                <td><span className="pill">{r.status}</span></td>
                <td><div className="actions"><Action r={r} />{!['완료', '취소', '확정'].includes(r.status) && <button className="btn" onClick={() => act(r.id, post(r.id, 'cancel', { reason: '운영취소' }))}>취소</button>}</div></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="sub" style={{ padding: 20 }}>예약이 없습니다. 사용자 웹에서 예약을 생성해 보세요.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
