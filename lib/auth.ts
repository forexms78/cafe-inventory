import { CafeUser } from '@/types';

const SESSION_KEY = 'cafe_session';

export function saveSession(user: CafeUser) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function getSession(): CafeUser | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

// 로드 때 서버 세션(쿠키) 확인 — 401이면 로컬 세션도 지운다. 네트워크 오류면 그대로 둔다.
export async function verifySession(): Promise<CafeUser | null> {
  const session = getSession();
  if (!session) return null;
  const res = await fetch('/api/auth', { cache: 'no-store' }).catch(() => null);
  if (res?.status === 401) {
    clearSession();
    return null;
  }
  return session;
}

// 쓰기 요청용 fetch — 401이면 세션을 지우고 재고 화면을 새로 열어 로그인 창을 띄운다.
// 전체 새로고침이라 화면에만 남은 낙관적 갱신도 서버 값으로 돌아간다.
export async function authFetch(input: string, init?: RequestInit) {
  const res = await fetch(input, init);
  if (res.status === 401) {
    clearSession();
    window.location.assign('/?action=login');
  }
  return res;
}
