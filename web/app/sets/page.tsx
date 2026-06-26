'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, hasToken } from '../lib/api';

export default function SetsPage() {
  const [sets, setSets] = useState<any[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => { api('/sets').then(setSets).catch((e) => setErr(e.message)); }, []);

  async function buy(code: string) {
    setMsg(''); setErr('');
    if (!hasToken()) { setErr('구매하려면 먼저 로그인하세요.'); return; }
    try {
      const order = await api('/orders', { method: 'POST', body: JSON.stringify({ setCode: code, qty: 1 }) });
      const intent = await api('/payments/intent', { method: 'POST', body: JSON.stringify({ kind: 'ORDER', refId: order.id }) });
      // mock 결제 즉시 승인(웹훅)
      await api('/webhooks/pg', { method: 'POST', body: JSON.stringify({ pgTxnId: intent.pgTxnId, status: 'captured', signature: intent.mockSignature }) });
      setMsg(`${code} 세트 구매 완료(모의결제). 내 주문에서 확인하세요.`);
    } catch (e: any) { setErr(e.message); }
  }

  return (
    <section className="section">
      <div className="wrap">
        <h2 className="section-title">캠핑 세트 구매</h2>
        <p className="section-sub">3단 세트 중 가족에 맞는 구성을 선택하세요. (결제는 모의 처리됩니다)</p>
        {err && <div className="alert">{err} {!hasToken() && <Link href="/auth" style={{ color: 'var(--accent)' }}>로그인 →</Link>}</div>}
        {msg && <div className="alert ok">{msg}</div>}
        <div className="cards">
          {sets.map((s) => (
            <article key={s.code} className={`card ${s.featured ? 'card-featured' : ''}`}>
              <h3>{s.name}</h3>
              <div className="price">{s.priceKrw.toLocaleString()}<span className="cur">원</span></div>
              <button className={`btn full ${s.featured ? 'btn-solid' : 'btn-line'}`} onClick={() => buy(s.code)}>구매하기</button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
