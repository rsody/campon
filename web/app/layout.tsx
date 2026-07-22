import './globals.css';
import Link from 'next/link';
import type { ReactNode } from 'react';
import AuthNav from './components/AuthNav';

export const metadata = {
  title: '캠프온 — 텐트 없이 시작하는 가족 캠핑',
  description: '꼭 필요한 것만 담은 캠핑 세트와 캠핑장 예약을 한 곳에서. 캠프온.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <header className="nav">
          <div className="wrap nav-inner">
            <Link className="brand" href="/">campon</Link>
            <nav className="nav-links">
              <Link href="/sets">세트</Link>
              <Link href="/forest">자연휴양림</Link>
              <Link href="/booking">캠핑장 예약</Link>
              <Link href="/apply">사전신청</Link>
            </nav>
            <AuthNav />
          </div>
        </header>
        <main>{children}</main>
        <footer className="footer">
          <div className="wrap">
            <strong>campon</strong> · 처음 캠핑을 가장 쉽게. <br />
            상호 미정 · 통신판매업 신고 준비중 · 문의 rhaps1dy@gmail.com<br />
            © 2026 campon. 출시 준비 중인 서비스입니다.
          </div>
        </footer>
      </body>
    </html>
  );
}
