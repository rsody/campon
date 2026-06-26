'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function Index() {
  const router = useRouter();
  useEffect(() => { router.replace('/dashboard'); }, []);
  return <p className="sub">이동 중…</p>;
}
