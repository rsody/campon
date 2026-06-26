'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Leads() {
  const [rows, setRows] = useState<any[]>([]);
  const [err, setErr] = useState('');
  useEffect(() => { api('/admin/leads').then(setRows).catch((e) => setErr(e.message)); }, []);
  return (
    <>
      <h1>리드 / 사전신청</h1>
      <p className="sub">폼 제출 → 자동 리드 생성 (운영어드민 §5.2)</p>
      {err && <div className="alert">{err}</div>}
      <div className="panel">
        <table>
          <thead><tr><th>이름</th><th>연락처</th><th>지역</th><th>요일</th><th>장비</th><th>인원</th><th>상태</th></tr></thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id}><td>{l.name}</td><td>{l.phone}</td><td>{l.region || '—'}</td><td>{l.preferredDow || '—'}</td><td>{l.equipmentStatus || '—'}</td><td>{l.familySize ?? '—'}</td><td><span className="pill">{l.status}</span></td></tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="sub" style={{ padding: 20 }}>리드가 없습니다.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
