'use client';
import './globals.css';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { hasToken, clearToken } from './lib/api';

const NAV = [['/inventory', '빈자리 입력'], ['/reservations', '예약 확인'], ['/settlements', '정산 조회']];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [authed, setAuthed] = useState(false);
  useEffect(() => {
    const ok = hasToken(); setAuthed(ok);
    if (!ok && path !== '/login') router.replace('/login');
  }, [path]);

  if (path === '/login') return <html lang="ko"><body>{children}</body></html>;
  return (
    <html lang="ko">
      <body>
        <div className="shell">
          <aside className="side">
            <div className="logo">campon 파트너</div>
            {NAV.map(([href, label]) => <Link key={href} href={href} className={path?.startsWith(href) ? 'active' : ''}>{label}</Link>)}
            <a style={{ cursor: 'pointer', marginTop: 14, display: 'block', padding: '9px 12px' }} onClick={() => { clearToken(); router.replace('/login'); }}>로그아웃</a>
          </aside>
          <div className="main">{authed ? children : <p className="sub">인증 확인 중…</p>}</div>
        </div>
      </body>
    </html>
  );
}
