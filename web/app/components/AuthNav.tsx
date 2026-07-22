'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { hasToken, clearToken, onAuthChange } from '../lib/api';

/**
 * 헤더 우측 로그인 상태 표시(클라이언트 아일랜드).
 * - 토큰은 localStorage에 있어 서버가 알 수 없으므로 마운트 후 반영.
 * - .auth-slot 고정 폭으로 상태 전환 시 레이아웃 점프 방지.
 */
export default function AuthNav() {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    const sync = () => setAuthed(hasToken());
    sync();
    setReady(true);
    return onAuthChange(sync);
  }, []);

  if (!ready) return <span className="auth-slot" aria-hidden="true" />;

  if (!authed) {
    return (
      <span className="auth-slot">
        <Link href="/auth" className="btn btn-line">로그인</Link>
      </span>
    );
  }

  return (
    <span className="auth-slot auth-actions">
      <Link href="/me" className="auth-me">내 예약</Link>
      <button
        className="btn btn-line"
        onClick={() => { clearToken(); location.href = '/'; }}
      >
        로그아웃
      </button>
    </span>
  );
}
