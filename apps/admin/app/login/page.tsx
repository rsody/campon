'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, setToken } from '../lib/api';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('admin@campon.local');
  const [password, setPassword] = useState('admin1234');
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      const res = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      if (!['admin', 'operator', 'cs', 'logistics'].includes(res.role)) {
        setErr('운영 권한이 없는 계정입니다.'); return;
      }
      setToken(res.accessToken);
      router.replace('/dashboard');
    } catch (e: any) { setErr(e.message); }
  }

  return (
    <div className="login">
      <h1>운영 콘솔 로그인</h1>
      <p className="sub">campon admin</p>
      {err && <div className="alert">{err}</div>}
      <form onSubmit={submit}>
        <label className="field">이메일<input value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field">비밀번호<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button className="btn btn-solid" style={{ width: '100%' }} type="submit">로그인</button>
      </form>
      <p className="sub" style={{ marginTop: 14, fontSize: 12 }}>시드 계정: admin@campon.local / admin1234</p>
    </div>
  );
}
