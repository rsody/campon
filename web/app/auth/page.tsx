'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, setToken } from '../lib/api';

const PW_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/; // 8자+ 영문·숫자 포함
const PHONE_RULE = /^01[0-9]-?\d{3,4}-?\d{4}$/;

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [phone, setPhone] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [agreedPrivacy, setAgreedPrivacy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);

  const isRegister = mode === 'register';

  function switchMode(next: 'login' | 'register') {
    setMode(next); setErr(''); setOk('');
    setPassword(''); setPasswordConfirm('');
  }

  // 등록 폼 클라이언트 유효성(서버도 동일하게 재검증)
  function validateRegister(): string | null {
    if (!PW_RULE.test(password)) return '비밀번호는 8자 이상이며 영문과 숫자를 포함해야 합니다.';
    if (password !== passwordConfirm) return '비밀번호가 일치하지 않습니다.';
    if (phone && !PHONE_RULE.test(phone)) return '연락처 형식이 올바르지 않습니다. (예: 010-1234-5678)';
    if (!agreedTerms || !agreedPrivacy) return '이용약관과 개인정보 수집·이용에 동의해 주세요.';
    return null;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr(''); setOk('');

    if (isRegister) {
      const v = validateRegister();
      if (v) { setErr(v); return; }
    }

    setBusy(true);
    try {
      const path = isRegister ? '/auth/register' : '/auth/login';
      const body = isRegister
        ? { email, password, phone: phone || undefined, agreedTerms, agreedPrivacy }
        : { email, password };
      const res = await api(path, { method: 'POST', body: JSON.stringify(body) });
      setToken(res.accessToken, res.role);
      if (isRegister) {
        setOk('가입이 완료되었습니다. 첫 예약을 도와드릴게요 …');
        setTimeout(() => router.push('/booking'), 700);
      } else {
        setOk('로그인되었습니다. 이동합니다 …');
        setTimeout(() => router.push('/me'), 500);
      }
    } catch (e: any) {
      setErr(e.message || '요청에 실패했습니다.');
      setBusy(false);
    }
  }

  const pwWeak = isRegister && password.length > 0 && !PW_RULE.test(password);
  const pwMismatch = isRegister && passwordConfirm.length > 0 && password !== passwordConfirm;

  return (
    <section className="section">
      <div className="wrap" style={{ maxWidth: 440 }}>
        <h2 className="section-title">{isRegister ? '회원가입' : '로그인'}</h2>
        <p className="section-sub">
          {isRegister ? '이미 계정이 있으신가요? ' : '계정이 없으신가요? '}
          <a className="link-accent" onClick={() => switchMode(isRegister ? 'login' : 'register')}>
            {isRegister ? '로그인' : '회원가입'}
          </a>
        </p>
        {err && <div className="alert">{err}</div>}
        {ok && <div className="alert ok">{ok}</div>}
        <form onSubmit={submit} noValidate>
          <label className="field">이메일
            <input type="email" autoComplete="email" value={email}
              onChange={(e) => setEmail(e.target.value)} required disabled={busy} />
          </label>
          <label className="field">비밀번호
            <input type="password" autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={password} onChange={(e) => setPassword(e.target.value)} required disabled={busy}
              aria-invalid={pwWeak} />
            {isRegister && (
              <span className={`hint ${pwWeak ? 'hint-warn' : ''}`}>
                8자 이상, 영문과 숫자를 포함해 주세요.
              </span>
            )}
          </label>
          {isRegister && (
            <label className="field">비밀번호 확인
              <input type="password" autoComplete="new-password" value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)} required disabled={busy}
                aria-invalid={pwMismatch} />
              {pwMismatch && <span className="hint hint-warn">비밀번호가 일치하지 않습니다.</span>}
            </label>
          )}
          {isRegister && (
            <label className="field">연락처 <span className="note">(선택)</span>
              <input type="tel" inputMode="tel" value={phone}
                onChange={(e) => setPhone(e.target.value)} placeholder="010-1234-5678" disabled={busy} />
              <span className="hint">예약 확인과 자리 안내를 받으실 번호입니다.</span>
            </label>
          )}
          {isRegister && (
            <div className="consent">
              <label className="check">
                <input type="checkbox" checked={agreedTerms}
                  onChange={(e) => setAgreedTerms(e.target.checked)} disabled={busy} />
                <span>[필수] <Link href="/terms" className="link-accent" target="_blank">이용약관</Link>에 동의합니다.</span>
              </label>
              <label className="check">
                <input type="checkbox" checked={agreedPrivacy}
                  onChange={(e) => setAgreedPrivacy(e.target.checked)} disabled={busy} />
                <span>[필수] <Link href="/privacy" className="link-accent" target="_blank">개인정보 수집·이용</Link>에 동의합니다.</span>
              </label>
            </div>
          )}
          <button className="btn btn-solid full" type="submit" disabled={busy}>
            {busy ? '처리 중 …' : isRegister ? '가입하기' : '로그인'}
          </button>
        </form>
      </div>
    </section>
  );
}
