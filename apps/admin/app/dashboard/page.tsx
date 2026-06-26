'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

const CARDS: [string, string, boolean?][] = [
  ['newLeads', '신규 리드'],
  ['securing', '자리확보중'],
  ['awaitingPay', '결제 대기(확정)'],
  ['todayDispatch', '배송 대기'],
  ['openCs', '미처리 CS', true],
  ['settlementDue', '정산 승인대기', true],
  ['assetWarn', '자산 경고', true],
];

export default function Dashboard() {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState('');
  useEffect(() => { api('/admin/dashboard').then(setD).catch((e) => setErr(e.message)); }, []);
  return (
    <>
      <h1>오늘 할 일</h1>
      <p className="sub">상태별 운영 현황 — 운영어드민 명세 §5.1</p>
      {err && <div className="alert">{err}</div>}
      <div className="grid">
        {CARDS.map(([k, label, warn]) => (
          <div key={k} className={`kpi ${warn ? 'warn' : ''}`}>
            <div className="n">{d ? d[k] ?? 0 : '—'}</div>
            <div className="l">{label}</div>
          </div>
        ))}
      </div>
    </>
  );
}
