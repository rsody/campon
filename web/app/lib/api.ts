'use client';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:8100/api/v1';

const TOKEN_KEY = 'campon_token';
const ROLE_KEY = 'campon_role';
export const AUTH_EVENT = 'campon-auth';

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const t = localStorage.getItem(TOKEN_KEY);
  return t ? { Authorization: `Bearer ${t}` } : {};
}

export async function api(path: string, opts: RequestInit = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...(opts.headers || {}),
    },
    cache: 'no-store',
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    // 401: 만료·미인증 → 토큰 정리해 헤더/가드가 즉시 반영되게
    if (res.status === 401) clearToken();
    throw new Error(body?.message || `요청 실패 (${res.status})`);
  }
  return body;
}

function emitAuthChange() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(AUTH_EVENT));
}

export function setToken(token: string, role?: string) {
  localStorage.setItem(TOKEN_KEY, token);
  if (role) localStorage.setItem(ROLE_KEY, role);
  emitAuthChange();
}
export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
  emitAuthChange();
}
export function hasToken() {
  return typeof window !== 'undefined' && !!localStorage.getItem(TOKEN_KEY);
}
export function getRole(): string | null {
  return typeof window === 'undefined' ? null : localStorage.getItem(ROLE_KEY);
}

/** 로그인 상태 변화를 구독(같은 탭 커스텀 이벤트 + 다른 탭 storage 이벤트). 해제 함수 반환. */
export function onAuthChange(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === TOKEN_KEY || e.key === null) cb();
  };
  window.addEventListener(AUTH_EVENT, cb);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(AUTH_EVENT, cb);
    window.removeEventListener('storage', onStorage);
  };
}
