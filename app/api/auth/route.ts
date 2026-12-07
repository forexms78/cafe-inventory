import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getDb } from '@/lib/db';
import { requireUser, SESSION_COOKIE, SESSION_MAX_AGE } from '@/lib/session';
import { CafeUser } from '@/types';

export async function GET() {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  return NextResponse.json(user, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const { password } = await req.json();

  let users: (CafeUser & { password_hash: string })[];
  try {
    ({ results: users } = await getDb()
      .prepare('SELECT * FROM cafe_users')
      .all<CafeUser & { password_hash: string }>());
  } catch {
    return NextResponse.json({ error: '인증 실패' }, { status: 401 });
  }

  for (const user of users) {
    const match = await bcrypt.compare(password, user.password_hash);
    if (match) {
      const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
      try {
        await getDb()
          .prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)')
          .bind(token, user.id, new Date().toISOString())
          .run();
      } catch {
        return NextResponse.json({ error: '로그인할 수 없습니다. 잠시 뒤 다시 시도해 주세요.' }, { status: 500 });
      }
      const res = NextResponse.json({ id: user.id, name: user.name, role: user.role });
      res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: SESSION_MAX_AGE });
      return res;
    }
  }

  return NextResponse.json({ error: '비밀번호가 틀렸습니다' }, { status: 401 });
}

export async function DELETE(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) await getDb().prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
