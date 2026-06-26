'use client';
import './globals.css';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { hasToken, clearToken } from './lib/api';

const NAV = [
  ['/dashboard', '대시보드'],
  ['/reservations', '예약'],
  ['/leads', '리드'],
  ['/logistics', '물류'],
  ['/settlements', '정산'],
  ['/cs', 'CS'],
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    const ok = hasToken();
    setAuthed(ok);
    if (!ok && path !== '/login') router.replace('/login');
  }, [path]);

  if (path === '/login') {
    return <html lang="ko"><body>{children}</body></html>;
  }

  return (
    <html lang="ko">
      <body>
        <div className="shell">
          <aside className="side">
            <div className="logo">campon 어드민</div>
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} className={path?.startsWith(href) ? 'active' : ''}>{label}</Link>
            ))}
            <div className="role">운영 콘솔</div>
            <a style={{ cursor: 'pointer', marginTop: 8 }} onClick={() => { clearToken(); router.replace('/login'); }}>로그아웃</a>
          </aside>
          <div className="main">{authed ? children : <p className="sub">인증 확인 중…</p>}</div>
        </div>
      </body>
    </html>
  );
}
