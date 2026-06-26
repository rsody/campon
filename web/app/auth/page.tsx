'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, setToken } from '../lib/api';

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(''); setOk('');
    try {
      const path = mode === 'login' ? '/auth/login' : '/auth/register';
      const body = mode === 'login' ? { email, password } : { email, password, phone };
      const res = await api(path, { method: 'POST', body: JSON.stringify(body) });
      setToken(res.accessToken);
      setOk('완료되었습니다. 이동합니다…');
      setTimeout(() => router.push('/me'), 500);
    } catch (e: any) { setErr(e.message); }
  }

  return (
    <section className="section">
      <div className="wrap" style={{ maxWidth: 420 }}>
        <h2 className="section-title">{mode === 'login' ? '로그인' : '회원가입'}</h2>
        <p className="section-sub">
          {mode === 'login' ? '계정이 없으신가요? ' : '이미 계정이 있으신가요? '}
          <a style={{ color: 'var(--accent)', cursor: 'pointer' }} onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
            {mode === 'login' ? '회원가입' : '로그인'}
          </a>
        </p>
        {err && <div className="alert">{err}</div>}
        {ok && <div className="alert ok">{ok}</div>}
        <form onSubmit={submit}>
          <label className="field">이메일<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label className="field">비밀번호<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          {mode === 'register' && <label className="field">연락처<input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010-0000-0000" /></label>}
          <button className="btn btn-solid full" type="submit">{mode === 'login' ? '로그인' : '가입하기'}</button>
        </form>
      </div>
    </section>
  );
}
