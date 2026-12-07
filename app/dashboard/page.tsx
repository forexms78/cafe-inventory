import { ChevronRight } from 'lucide-react';
import { List } from '@astryxdesign/core/List';
import { Item as Row } from '@astryxdesign/core/Item';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { PageHead } from '@/components/CharacterCard';
import '../status.css';
import { getDb } from '@/lib/db';
import { Item, CATEGORIES, getStockStatus } from '@/types';

export const dynamic = 'force-dynamic';

async function getItems(): Promise<Item[]> {
  try {
    const { results } = await getDb()
      .prepare('SELECT * FROM items ORDER BY sort_order NULLS LAST')
      .all<Item>();
    return results;
  } catch {
    return [];
  }
}

export default async function DashboardPage() {
  const items = await getItems();

  const danger = items.filter(i => getStockStatus(i) === 'danger');
  const warning = items.filter(i => getStockStatus(i) === 'warning');
  const ok = items.filter(i => getStockStatus(i) === 'ok');
  const total = (i: Item) => i.stock + (i.pantry_stock ?? 0) + (i.office_stock ?? 0);

  return (
    <main className="view">
      <PageHead title="현황" />
      <p className="hd-sub">{new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' })} 기준</p>

      {items.length === 0 ? (
        <div className="empty">
          <b>아직 등록된 품목이 없어요</b>
          <p>재고 화면에서 품목을 추가해 보세요</p>
        </div>
      ) : (
      <>
      <div className="sum">
        <div><p className="k">전체</p><p className="n">{items.length}</p></div>
        <div><p className="k">부족</p><p className="n bad">{danger.length}</p></div>
        <div><p className="k">주의</p><p className="n warn">{warning.length}</p></div>
        <div><p className="k">정상</p><p className="n">{ok.length}</p></div>
      </div>

      {CATEGORIES.map(category => {
        const low = items.filter(i => i.category === category && getStockStatus(i) !== 'ok');
        return (
          <section key={category} className="cat-sec">
            <h2 className="sec-t">{category} <span className="cnt">{low.length ? `부족·주의 ${low.length}` : '모두 정상'}</span></h2>
            {low.length > 0 && (
              <List hasDividers density="compact">
                {low.map(item => {
                  const isDanger = getStockStatus(item) === 'danger';
                  return (
                    <Row
                      key={item.id}
                      as="li"
                      density="compact"
                      href="/"
                      label={item.name}
                      description={
                        <span className="ds">
                          <StatusDot variant={isDanger ? 'error' : 'warning'} label={isDanger ? '부족' : '주의'} />
                          <span>재고 {total(item)} · 최소 {item.min_qty}</span>
                        </span>
                      }
                      endContent={<span className="chev"><ChevronRight size={18} aria-hidden="true" /></span>}
                    />
                  );
                })}
              </List>
            )}
          </section>
        );
      })}
      </>
      )}
    </main>
  );
}
