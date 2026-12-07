import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { CafeUser, Role } from '@/types';

export const SESSION_COOKIE = 'cafe_sid';
export const SESSION_MAX_AGE = 180 * 24 * 60 * 60; // 초

// 쿠키 → sessions JOIN cafe_users. 로그인 없으면 401, roles 밖이면 403 응답을 돌려준다.
// ponytail: 만료 행은 지우지 않고 조회에서만 거른다 — 행이 쌓여 문제되면 로그인 때 정리.
export async function requireUser(roles?: Role[]): Promise<CafeUser | NextResponse> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const since = new Date(Date.now() - SESSION_MAX_AGE * 1000).toISOString();
  const user = token
    ? await getDb()
        .prepare('SELECT u.id, u.name, u.role FROM sessions s JOIN cafe_users u ON u.id = s.user_id WHERE s.token = ? AND s.created_at > ?')
        .bind(token, since)
        .first<CafeUser>()
    : null;
  if (!user) return NextResponse.json({ error: '다시 로그인해주세요' }, { status: 401 });
  if (roles && !roles.includes(user.role)) return NextResponse.json({ error: '권한이 없습니다' }, { status: 403 });
  return user;
}
