'use client';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api, hasToken } from '../../lib/api';

interface ZoneAvail { name: string; kind?: string; status: string; remaining: number; totalUnits: number }
interface Day { date: string; status: string; remaining: number; totalUnits: number; zones: ZoneAvail[] }
interface CalResp {
  campground: { id: string; name: string; region?: string; category?: string; addr?: string; intro?: string; imageUrl?: string; reserveUrl: string; sourceUrl?: string };
  syncedAt?: string;
  range: { from: string; to: string };
  days: Day[];
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const STATUS_CLASS: Record<string, string> = { '가용': 'ok', '마감': 'full', '추첨': 'lottery', '미운영': 'closed' };

function ymd(d: Date) { return d.toISOString().slice(0, 10); }

export default function ForestCalendarPage() {
  const params = useParams();
  const id = String(params.id);
  const [data, setData] = useState<CalResp | null>(null);
  const [err, setErr] = useState('');
  const [selected, setSelected] = useState<string>('');
  const [watchMsg, setWatchMsg] = useState('');
  const [email, setEmail] = useState('');

  useEffect(() => {
    const from = ymd(new Date());
    const to = new Date(); to.setUTCDate(to.getUTCDate() + 59);
    api(`/forest/campgrounds/${id}/calendar?from=${from}&to=${ymd(to)}`)
      .then((d: CalResp) => { setData(d); if (d.days[0]) setSelected(d.days[0].date); })
      .catch((e) => setErr(e.message));
  }, [id]);

  const dayMap = useMemo(() => new Map((data?.days || []).map((d) => [d.date, d])), [data]);

  // 표시할 달(월) 목록 계산
  const months = useMemo(() => {
    if (!data) return [] as { y: number; m: number }[];
    const set = new Set<string>();
    for (const d of data.days) { const [y, m] = d.date.split('-'); set.add(`${y}-${m}`); }
    return [...set].sort().map((s) => ({ y: +s.split('-')[0], m: +s.split('-')[1] - 1 }));
  }, [data]);

  const sel = selected ? dayMap.get(selected) : undefined;
  const cg = data?.campground;

  async function submitWatch(e: React.FormEvent) {
    e.preventDefault();
    setWatchMsg('');
    if (!selected) { setWatchMsg('먼저 날짜를 선택하세요.'); return; }
    try {
      await api('/forest/watch', {
        method: 'POST',
        body: JSON.stringify({ campgroundId: id, fromDate: selected, toDate: selected, email: email || undefined }),
      });
      setWatchMsg('빈자리 알림을 신청했습니다. 자리가 열리면 알려드릴게요.');
    } catch (e: any) { setWatchMsg(e.message); }
  }

  if (err) return <section className="section"><div className="wrap"><div className="alert">{err}</div><Link href="/forest">← 목록으로</Link></div></section>;
  if (!data || !cg) return <section className="section"><div className="wrap"><p className="note">불러오는 중…</p></div></section>;

  const syncedLabel = data.syncedAt ? new Date(data.syncedAt).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }) : '정보 없음';

  return (
    <section className="section">
      <div className="wrap">
        <Link href="/forest" className="note">← 자연휴양림 목록</Link>

        <div className="forest-head">
          <div className="forest-head-media" role="img" aria-label={`${cg.name} 사진`}
            style={{ backgroundImage: cg.imageUrl ? `url(${cg.imageUrl})` : undefined }} />
          <div>
            <div className="forest-badges">
              {cg.category && <span className="tag">{cg.category}</span>}
              {cg.region && <span className="pill">{cg.region}</span>}
            </div>
            <h2 className="section-title" style={{ margin: '4px 0' }}>{cg.name}</h2>
            <p className="note">📍 {cg.addr}</p>
            <p className="note" style={{ maxWidth: '52ch' }}>{cg.intro}</p>
            <p className="note" style={{ color: 'var(--muted)' }}>빈자리 기준시각: <b>{syncedLabel}</b></p>
          </div>
        </div>

        {/* 범례 */}
        <div className="legend">
          <span><i className="dot ok" /> 가용(잔여수)</span>
          <span><i className="dot lottery" /> 추첨(성수기)</span>
          <span><i className="dot full" /> 마감</span>
          <span><i className="dot none" /> 정보없음</span>
        </div>

        <div className="forest-cal-layout">
          {/* 캘린더 */}
          <div className="cal-wrap">
            {months.map(({ y, m }) => {
              const first = new Date(Date.UTC(y, m, 1));
              const lead = first.getUTCDay();
              const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
              const cells: (string | null)[] = [];
              for (let i = 0; i < lead; i++) cells.push(null);
              for (let d = 1; d <= daysInMonth; d++) cells.push(ymd(new Date(Date.UTC(y, m, d))));
              return (
                <div key={`${y}-${m}`} className="cal-month">
                  <h4 className="cal-title">{y}년 {m + 1}월</h4>
                  <div className="cal-grid cal-head">{WEEK.map((w) => <div key={w} className="cal-dow">{w}</div>)}</div>
                  <div className="cal-grid">
                    {cells.map((date, i) => {
                      if (!date) return <div key={i} className="cal-cell cal-empty" />;
                      const day = dayMap.get(date);
                      const cls = day ? STATUS_CLASS[day.status] || 'none' : 'none';
                      const dnum = +date.split('-')[2];
                      return (
                        <button
                          key={i}
                          className={`cal-cell ${cls} ${selected === date ? 'cal-sel' : ''}`}
                          onClick={() => { setSelected(date); setWatchMsg(''); }}
                          disabled={!day}
                          title={day ? `${date} · ${day.status}${day.remaining ? ` · 잔여 ${day.remaining}` : ''}` : `${date} · 정보없음`}
                        >
                          <span className="cal-num">{dnum}</span>
                          {day && day.status === '가용' && <span className="cal-rem">{day.remaining}</span>}
                          {day && day.status === '추첨' && <span className="cal-rem sm">추첨</span>}
                          {day && day.status === '마감' && <span className="cal-rem sm">마감</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 선택 날짜 상세 + 예약 딥링크 */}
          <aside className="cal-side">
            <div className="card">
              <h3 style={{ marginTop: 0 }}>{selected || '날짜 선택'}</h3>
              {sel ? (
                <>
                  <p className="note">대표 상태: <b className={`stxt ${STATUS_CLASS[sel.status]}`}>{sel.status}</b> · 총 잔여 {sel.remaining} / {sel.totalUnits}면</p>
                  <ul className="spec">
                    {sel.zones.map((z) => (
                      <li key={z.name} style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{z.name}{z.kind ? ` · ${z.kind}` : ''}</span>
                        <span className={`stxt ${STATUS_CLASS[z.status]}`}>
                          {z.status === '가용' ? `잔여 ${z.remaining}/${z.totalUnits}` : z.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <a className="btn btn-solid full" href={cg.reserveUrl} target="_blank" rel="noopener noreferrer">
                    숲나들e에서 예약하기 ↗
                  </a>
                  <p className="note" style={{ marginTop: 8 }}>
                    실제 예약·결제는 숲나들e에서 진행됩니다. 버튼을 누르면 새 창에서 <b>{cg.name}</b>을(를) 검색해 예약을 마치세요.
                  </p>
                </>
              ) : (
                <p className="note">캘린더에서 날짜를 선택하면 구역별 빈자리와 예약 링크가 표시됩니다.</p>
              )}
            </div>

            {/* 빈자리 알림 신청 */}
            <form className="card" onSubmit={submitWatch} style={{ marginTop: 14 }}>
              <h3 style={{ marginTop: 0 }}>빈자리 알림 신청</h3>
              <p className="note">선택한 날짜({selected || '—'})에 자리가 열리면 알려드립니다.</p>
              {!hasToken() && (
                <label className="field">이메일
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
                </label>
              )}
              <button className="btn btn-line full" type="submit">알림 받기</button>
              {watchMsg && <div className="alert ok" style={{ marginTop: 10 }}>{watchMsg}</div>}
            </form>
          </aside>
        </div>
      </div>
    </section>
  );
}
