'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api } from '../lib/api';

interface Zone { name: string; kind?: string; totalUnits: number }
interface Camp {
  id: string; name: string; region?: string; category?: string; addr?: string;
  intro?: string; imageUrl?: string; reserveUrl: string; syncedAt?: string; zones: Zone[];
}

export default function ForestListPage() {
  const [camps, setCamps] = useState<Camp[]>([]);
  const [region, setRegion] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    api('/forest/campgrounds')
      .then(setCamps)
      .catch((e) => setErr(e.message));
  }, []);

  const regions = useMemo(
    () => [...new Set(camps.map((c) => c.region).filter(Boolean))] as string[],
    [camps],
  );
  const shown = region ? camps.filter((c) => c.region === region) : camps;

  return (
    <section className="section">
      <div className="wrap">
        <p className="eyebrow">숲나들e · 국립자연휴양림</p>
        <h2 className="section-title">자연휴양림 빈자리 한눈에</h2>
        <p className="section-sub">
          국립자연휴양림의 날짜별 빈자리를 모아서 보여드립니다. 원하는 날을 고른 뒤
          <b> 숲나들e</b>에서 실제 예약을 마치시면 됩니다. 빈자리 정보는 정기적으로 갱신됩니다.
        </p>

        {err && <div className="alert">{err}</div>}

        <div className="forest-filters">
          <button className={`chip ${region === '' ? 'chip-on' : ''}`} onClick={() => setRegion('')}>전체</button>
          {regions.map((r) => (
            <button key={r} className={`chip ${region === r ? 'chip-on' : ''}`} onClick={() => setRegion(r)}>{r}</button>
          ))}
        </div>

        <div className="cards forest-grid">
          {shown.map((c) => (
            <article key={c.id} className="card forest-card">
              <div className="card-media" role="img" aria-label={`${c.name} 사진`}
                style={{ backgroundImage: c.imageUrl ? `url(${c.imageUrl})` : undefined }} />
              <div className="forest-badges">
                {c.category && <span className="tag">{c.category}</span>}
                {c.region && <span className="pill">{c.region}</span>}
              </div>
              <h3 style={{ margin: '4px 0' }}>{c.name}</h3>
              <p className="note" style={{ minHeight: 38 }}>{c.intro}</p>
              <p className="note" style={{ color: 'var(--muted)' }}>📍 {c.addr}</p>
              <ul className="spec">
                {c.zones.map((z) => (
                  <li key={z.name}>{z.name}{z.kind ? ` · ${z.kind}` : ''} · {z.totalUnits}면</li>
                ))}
              </ul>
              <div style={{ marginTop: 'auto', display: 'flex', gap: 8 }}>
                <Link href={`/forest/${c.id}`} className="btn btn-solid full">빈자리 캘린더 보기 →</Link>
              </div>
            </article>
          ))}
        </div>

        {!err && shown.length === 0 && <p className="note">불러오는 중이거나 표시할 휴양림이 없습니다.</p>}

        <p className="note" style={{ marginTop: 20 }}>
          ※ 캠프온은 국립자연휴양림 정보를 정리해 보여드리는 안내 서비스입니다. 실제 예약·결제·취소는
          숲나들e(한국산림복지진흥원)에서 진행되며, 빈자리 정보는 갱신 시점 기준으로 실제와 다를 수 있습니다.
        </p>
      </div>
    </section>
  );
}
