'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

function nextDays(n: number): string[] {
  const out: string[] = [];
  const base = new Date('2026-07-01T00:00:00Z');
  for (let i = 0; i < n; i++) { const d = new Date(base); d.setUTCDate(d.getUTCDate() + i); out.push(d.toISOString().slice(0, 10)); }
  return out;
}

export default function Inventory() {
  const [cgs, setCgs] = useState<any[]>([]);
  const [siteId, setSiteId] = useState('');
  const [slots, setSlots] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const days = nextDays(28);

  useEffect(() => { api('/owner/campgrounds').then((c) => { setCgs(c); if (c[0]?.sites?.[0]) setSiteId(c[0].sites[0].id); }).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { if (siteId) loadSlots(); }, [siteId]);

  async function loadSlots() {
    setErr('');
    try {
      const data = await api(`/owner/inventory?siteId=${siteId}&from=${days[0]}&to=${days[days.length - 1]}`);
      const map: Record<string, string> = {};
      for (const s of data) map[String(s.date).slice(0, 10)] = s.status;
      setSlots(map); setSelected(new Set());
    } catch (e: any) { setErr(e.message); }
  }

  function toggle(d: string) {
    if (slots[d] === '예약' || slots[d] === '홀드') return;
    const n = new Set(selected); n.has(d) ? n.delete(d) : n.add(d); setSelected(n);
  }

  async function apply(open: boolean) {
    setErr(''); setMsg('');
    if (selected.size === 0) { setErr('날짜를 선택하세요.'); return; }
    try {
      await api('/owner/inventory', { method: 'POST', body: JSON.stringify({ siteId, dates: [...selected], open }) });
      setMsg(`${selected.size}개 날짜를 ${open ? '오픈' : '마감'}했습니다.`);
      await loadSlots();
    } catch (e: any) { setErr(e.message); }
  }

  const allSites = cgs.flatMap((c) => (c.sites || []).map((s: any) => ({ ...s, cg: c.name })));

  return (
    <>
      <h1>빈자리 입력</h1>
      <p className="sub">날짜를 선택해 오픈/마감을 설정합니다. 예약/홀드된 날짜는 변경할 수 없습니다. (DATA §4 반자동 대행)</p>
      {err && <div className="alert">{err}</div>}
      {msg && <div className="alert ok">{msg}</div>}
      <div className="bar">
        <select value={siteId} onChange={(e) => setSiteId(e.target.value)}>
          {allSites.map((s) => <option key={s.id} value={s.id}>{s.cg} · {s.name}</option>)}
        </select>
        <button className="btn btn-solid" onClick={() => apply(true)}>선택 오픈</button>
        <button className="btn" onClick={() => apply(false)}>선택 마감</button>
        <span className="sub" style={{ margin: 0 }}>· 2026-07 기준 28일</span>
      </div>
      <div className="panel" style={{ padding: 16 }}>
        <div className="cal">
          {days.map((d) => {
            const st = slots[d];
            const cls = st === '예약' || st === '홀드' ? 'res' : st === '마감' ? 'blocked' : 'open';
            return (
              <div key={d} className={`cell ${cls} ${selected.has(d) ? 'sel' : ''}`} onClick={() => toggle(d)}>
                <div>{d.slice(5)}</div>
                <div style={{ fontSize: 11, color: '#6b7280' }}>{st || '가용'}</div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
