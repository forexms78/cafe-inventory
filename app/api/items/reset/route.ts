import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// body: { snapshot: [{ id, stock }] } — 초기화를 누른 화면이 본 값. 그사이 다른 기기가 바꾼 행은 건드리지 않는다
// ponytail: 한 문장 + JSON 한 개로 — 행마다 문장을 나누면 D1 무료 플랜 호출당 쿼리 한도(50)·바인딩 한도(100)에 걸린다
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const snapshot = body?.snapshot;
  if (!Array.isArray(snapshot) || !snapshot.every(s => typeof s?.id === 'string' && Number.isInteger(s?.stock))) {
    return NextResponse.json({ error: 'snapshot required' }, { status: 400 });
  }
  const rows = snapshot.filter(s => s.stock > 0).map(s => ({ id: s.id, stock: s.stock }));
  try {
    if (rows.length > 0) {
      await getDb()
        .prepare(`UPDATE items SET stock = 0 WHERE EXISTS (
          SELECT 1 FROM json_each(?1) j
          WHERE json_extract(j.value, '$.id') = items.id AND json_extract(j.value, '$.stock') = items.stock)`)
        .bind(JSON.stringify(rows))
        .run();
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
