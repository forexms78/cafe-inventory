import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireUser } from '@/lib/session';

export async function GET(req: NextRequest) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const limitParam = req.nextUrl.searchParams.get('limit');
  const limit = Math.min(parseInt(limitParam ?? '200', 10), 1000);
  try {
    const { results } = await getDb()
      .prepare('SELECT * FROM stock_logs ORDER BY created_at DESC LIMIT ?')
      .bind(limit)
      .all();
    return NextResponse.json(results);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const body = await req.json();
  const id = crypto.randomUUID();
  try {
    await getDb()
      .prepare('INSERT INTO stock_logs (id, created_at, item_name, field, old_value, new_value, user_name) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(id, new Date().toISOString(), body.itemName ?? null, body.field ?? null, body.oldValue ?? null, body.newValue ?? null, user.name)
      .run();
    return NextResponse.json({ ok: true, id });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

// 한 건 삭제: 개발자는 아무 로그나, 그 밖은 자기 이름으로 남은 로그만(재고 화면 실행취소용)
// 전체 삭제: 개발자만(로그 삭제 UI는 기록 화면의 개발자 전용 단추뿐)
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  const user = await requireUser(id ? undefined : ['developer']);
  if (user instanceof NextResponse) return user;
  try {
    if (id) {
      const deleted = user.role === 'developer'
        ? await getDb().prepare('DELETE FROM stock_logs WHERE id = ? RETURNING id').bind(id).first()
        : await getDb().prepare('DELETE FROM stock_logs WHERE id = ? AND user_name = ? RETURNING id').bind(id, user.name).first();
      if (!deleted) return NextResponse.json({ error: '지울 수 없는 기록입니다' }, { status: 404 });
    } else {
      await getDb().prepare('DELETE FROM stock_logs').run();
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
