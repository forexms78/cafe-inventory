import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getDb } from '@/lib/db';

// 바꾸는 사람이 오너·개발자 비밀번호를 함께 보내야 한다 — 없으면 누구나 아무 계정 비밀번호를 바꿀 수 있었다
export async function POST(req: NextRequest) {
  const { role, newPassword, myPassword } = await req.json().catch(() => ({}));
  if (!['owner', 'manager'].includes(role) || typeof newPassword !== 'string' || !newPassword.trim() || typeof myPassword !== 'string') {
    return NextResponse.json({ error: '입력이 올바르지 않습니다' }, { status: 400 });
  }
  try {
    const db = getDb();
    const { results } = await db
      .prepare("SELECT password_hash FROM cafe_users WHERE role IN ('owner', 'developer')")
      .all<{ password_hash: string }>();
    let allowed = false;
    for (const u of results) if (u.password_hash && await bcrypt.compare(myPassword, u.password_hash).catch(() => false)) { allowed = true; break; }
    if (!allowed) return NextResponse.json({ error: '내 비밀번호가 틀렸습니다' }, { status: 401 });
    await db
      .prepare('UPDATE cafe_users SET password_hash = ? WHERE role = ?')
      .bind(await bcrypt.hash(newPassword, 10), role)
      .run();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
