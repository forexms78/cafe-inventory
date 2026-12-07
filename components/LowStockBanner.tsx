'use client';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { CircleCheck } from 'lucide-react';
import { Item, getStockStatus } from '@/types';

interface Props {
  items: Item[];
  loading: boolean;
  failed?: boolean;
  onSelect: (item: Item) => void;
}

const totalStock = (i: Item) => i.stock + (i.pantry_stock ?? 0) + (i.office_stock ?? 0);

// 부족·주의 줄 — 옆으로 밀고, 품목을 누르면 그 줄로 간다. 로딩·0건·칩 모두 같은 높이라 아래가 밀리지 않는다
export default function LowStockBanner({ items, loading, failed, onSelect }: Props) {
  const danger = items.filter(i => getStockStatus(i) === 'danger');
  const warning = items.filter(i => getStockStatus(i) === 'warning');

  if (loading && failed) return null; // 첫 불러오기 실패 — 뼈대를 계속 그리지 않는다
  if (loading) {
    return (
      <div className="strip" aria-hidden="true">
        {[64, 96, 80, 88].map((w, n) => <Skeleton key={n} width={w} height={32} radius="rounded" index={n} />)}
      </div>
    );
  }
  if (danger.length === 0 && warning.length === 0) {
    return (
      <div className="strip">
        <p className="strip-ok"><CircleCheck size={18} strokeWidth={2} aria-hidden="true" />모든 품목 정상</p>
      </div>
    );
  }
  return (
    <div className="strip" role="group" aria-label="부족·주의 품목">
      <span className="strip-sum">
        <Badge variant="error" label={`부족 ${danger.length}`} />
        <Badge variant="warning" label={`주의 ${warning.length}`} />
      </span>
      {[...danger.map(i => [i, 'danger'] as const), ...warning.map(i => [i, 'warning'] as const)].map(([i, s]) => (
        <span className="chip" key={i.id} data-st={s}>
          <Button variant="secondary" size="md" label={i.name} endContent={<b className="chip-n">{totalStock(i)}</b>} onClick={() => onSelect(i)} />
        </span>
      ))}
    </div>
  );
}
