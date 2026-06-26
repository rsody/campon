'use client';
import { useState } from 'react';
import { api } from '../lib/api';

export default function ApplyPage() {
  const [form, setForm] = useState({ name: '', phone: '', region: '', preferredDow: '', equipmentStatus: '', familySize: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  function up(k: string, v: string) { setForm((f) => ({ ...f, [k]: v })); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(''); setErr('');
    try {
      const body: any = { name: form.name, phone: form.phone, region: form.region, preferredDow: form.preferredDow, equipmentStatus: form.equipmentStatus };
      if (form.familySize) body.familySize = Number(form.familySize);
      await api('/applications', { method: 'POST', body: JSON.stringify(body) });
      setMsg('사전신청이 접수되었습니다. 가장 먼저 안내드리겠습니다.');
      setForm({ name: '', phone: '', region: '', preferredDow: '', equipmentStatus: '', familySize: '' });
    } catch (e: any) { setErr(e.message); }
  }

  return (
    <section className="section">
      <div className="wrap" style={{ maxWidth: 520 }}>
        <h2 className="section-title">먼저 만나보세요</h2>
        <p className="section-sub">출시 전 사전신청을 받습니다. 신청해 주시면 첫 캠핑 준비를 함께 돕겠습니다.</p>
        {err && <div className="alert">{err}</div>}
        {msg && <div className="alert ok">{msg}</div>}
        <form onSubmit={submit}>
          <label className="field">이름<input value={form.name} onChange={(e) => up('name', e.target.value)} required placeholder="이름 또는 닉네임" /></label>
          <label className="field">연락처<input value={form.phone} onChange={(e) => up('phone', e.target.value)} required placeholder="010-0000-0000" /></label>
          <div className="grid2">
            <label className="field">관심 지역<input value={form.region} onChange={(e) => up('region', e.target.value)} placeholder="예: 수도권 근교" /></label>
            <label className="field">선호 요일
              <select value={form.preferredDow} onChange={(e) => up('preferredDow', e.target.value)}>
                <option value="">선택</option><option value="평일">평일</option><option value="주말">주말</option>
              </select>
            </label>
          </div>
          <div className="grid2">
            <label className="field">장비 보유
              <select value={form.equipmentStatus} onChange={(e) => up('equipmentStatus', e.target.value)}>
                <option value="">선택</option><option value="none">없음</option><option value="partial">일부</option><option value="full">대부분</option>
              </select>
            </label>
            <label className="field">인원<input type="number" min={1} max={8} value={form.familySize} onChange={(e) => up('familySize', e.target.value)} placeholder="예: 4" /></label>
          </div>
          <button className="btn btn-solid full" type="submit">사전신청 보내기</button>
          <p className="note" style={{ marginTop: 10 }}>신청 시 개인정보 수집·이용에 동의하는 것으로 간주됩니다.</p>
        </form>
      </div>
    </section>
  );
}
