import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getDb } from '@/lib/db';
import { requireUser, SESSION_COOKIE } from '@/lib/session';

// UI(메뉴 > 비밀번호 변경)와 같은 조건: 오너·개발자만, 대상은 오너·매니저만
export async function POST(req: NextRequest) {
  const user = await requireUser(['owner', 'developer']);
  if (user instanceof NextResponse) return user;
  const { role, newPassword } = await req.json();
  if ((role !== 'owner' && role !== 'manager') || typeof newPassword !== 'string' || !newPassword.trim()) {
    return NextResponse.json({ error: '잘못된 요청입니다' }, { status: 400 });
  }
  const hash = await bcrypt.hash(newPassword, 10);
  try {
    const db = getDb();
    // 바뀐 역할의 기존 로그인은 끊는다(지금 요청한 세션은 유지)
    await db.batch([
      db.prepare('UPDATE cafe_users SET password_hash = ? WHERE role = ?').bind(hash, role),
      db.prepare('DELETE FROM sessions WHERE user_id IN (SELECT id FROM cafe_users WHERE role = ?) AND token != ?')
        .bind(role, req.cookies.get(SESSION_COOKIE)?.value ?? ''),
    ]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
