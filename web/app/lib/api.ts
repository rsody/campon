'use client';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:8100/api/v1';

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const t = localStorage.getItem('campon_token');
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
  if (!res.ok) throw new Error(body?.message || `요청 실패 (${res.status})`);
  return body;
}

export function setToken(token: string) {
  localStorage.setItem('campon_token', token);
}
export function clearToken() {
  localStorage.removeItem('campon_token');
}
export function hasToken() {
  return typeof window !== 'undefined' && !!localStorage.getItem('campon_token');
}
