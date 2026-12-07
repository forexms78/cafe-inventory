'use client';
import { Check } from 'lucide-react';
import { List } from '@astryxdesign/core/List';
import { Item } from '@astryxdesign/core/Item';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { THEME_LIST, CHAR, type ThemeMode } from '@/lib/themes';
import { useTheme } from './ThemeProvider';

/** 메뉴의 테마 고르기 — 기본·우사기·쿠리만쥬 목록 + 밝게/어둡게 */
export default function ThemeButton() {
  const { theme, mode, setTheme, setMode } = useTheme();
  return (
    <>
      <List hasDividers density="balanced">
        {THEME_LIST.map(([k, label]) => {
          const c = CHAR[k];
          return (
            <Item
              key={k}
              as="li"
              density="balanced"
              align="center"
              isSelected={k === theme}
              onClick={() => setTheme(k)}
              startContent={
                <span className="th-thumb" data-k={k}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {c ? <img src={c.img} alt="" width={34} height={34} /> : <span />}
                </span>
              }
              label={label}
              endContent={k === theme ? <span className="th-on"><Check size={20} strokeWidth={2} aria-hidden="true" /></span> : <span />}
            />
          );
        })}
      </List>
      <div className="seg">
        <SegmentedControl label="밝기" value={mode} onChange={(m) => setMode(m as ThemeMode)} layout="fill" size="lg">
          <SegmentedControlItem value="light" label="밝게" />
          <SegmentedControlItem value="dark" label="어둡게" />
        </SegmentedControl>
      </div>
    </>
  );
}
