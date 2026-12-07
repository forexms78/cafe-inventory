'use client';
import { TabList, Tab } from '@astryxdesign/core/TabList';
import { CATEGORIES, Category } from '@/types';

interface Props {
  active: Category;
  onChange: (c: Category) => void;
}

// 옆으로 미는 카테고리 탭 — 넘김 화살표 아래 글자 흐림은 app/stock.css 의 .cats
export default function CategoryTabs({ active, onChange }: Props) {
  return (
    <div className="cats">
      <TabList value={active} onChange={v => onChange(v as Category)} size="lg" overflow="scroll" hasDivider aria-label="카테고리">
        {CATEGORIES.map(cat => <Tab key={cat} value={cat} label={cat} />)}
      </TabList>
    </div>
  );
}
