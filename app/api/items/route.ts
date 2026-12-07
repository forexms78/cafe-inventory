import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Item } from '@/types';

// 트러스트 바운더리: body 키를 그대로 컬럼에 쓰지 않고 화이트리스트로 제한
const COLS = ['category', 'name', 'unit', 'min_qty', 'stock', 'pantry_stock', 'office_stock', 'expiry_date', 'purchase_url', 'product_name', 'sort_order'];

export async function GET() {
  try {
    const { results } = await getDb()
      .prepare('SELECT * FROM items ORDER BY sort_order NULLS LAST')
      .all<Item>();
    return NextResponse.json(results, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  try {
    const db = getDb();
    const maxRow = await db.prepare('SELECT MAX(sort_order) AS max FROM items').first<{ max: number | null }>();
    const nextOrder = (maxRow?.max ?? 0) + 1;
    const cols = COLS.filter(c => c in body && c !== 'sort_order');
    const data = await db
      .prepare(`INSERT INTO items (id, created_at, sort_order${cols.map(c => `, ${c}`).join('')}) VALUES (?, ?, ?${', ?'.repeat(cols.length)}) RETURNING *`)
      .bind(crypto.randomUUID(), new Date().toISOString(), nextOrder, ...cols.map(c => body[c]))
      .first<Item>();
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

const STOCK_COLS = ['stock', 'pantry_stock', 'office_stock'];

// body: { id, ...컬럼값 } 은 절대값 저장, { id, field, delta } 는 서버에서 원자적으로 증감(+/− 단추)
// 응답: 바뀐 행 + prev(바뀌기 직전 행) — 기록의 old/new 를 서버 값으로 남기려고
export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id } = body;
  try {
    const db = getDb();
    let update;
    if ('delta' in body) {
      const { field, delta } = body;
      if (!STOCK_COLS.includes(field) || !Number.isInteger(delta)) {
        return NextResponse.json({ error: 'invalid delta' }, { status: 400 });
      }
      const next = `MAX(0, IFNULL(${field}, 0) + ?1)`;
      update = db
        .prepare(`UPDATE items SET ${field} = CASE WHEN unit = '%' THEN MIN(100, ${next}) ELSE ${next} END WHERE id = ?2 RETURNING *`)
        .bind(delta, id);
    } else {
      const cols = COLS.filter(c => c in body);
      update = db
        .prepare(`UPDATE items SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE id = ? RETURNING *`)
        .bind(...cols.map(c => body[c]), id);
    }
    // batch 는 한 트랜잭션 — 읽기와 쓰기 사이에 다른 요청이 끼지 않는다
    const [before, after] = (await db.batch([db.prepare('SELECT * FROM items WHERE id = ?').bind(id), update])) as { results: Item[] }[];
    const data = after.results[0];
    if (!data) return NextResponse.json({ error: 'row not found' }, { status: 500 });
    return NextResponse.json({ ...data, prev: before.results[0] });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const { id } = await req.json();
  try {
    await getDb().prepare('DELETE FROM items WHERE id = ?').bind(id).run();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
