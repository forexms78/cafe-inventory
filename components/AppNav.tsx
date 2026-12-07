'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Package, ChartPie, History, Menu, type LucideIcon } from 'lucide-react';
import { SideNav, SideNavItem } from '@astryxdesign/core/SideNav';
import { Badge } from '@astryxdesign/core/Badge';
import { Item, getStockStatus } from '@/types';
import { useTheme } from './ThemeProvider';
import { Logo } from './CharacterCard';

const TABS: [string, string, LucideIcon][] = [
  ['/', '재고', Package],
  ['/dashboard', '현황', ChartPie],
  ['/logs', '기록', History],
  ['/menu', '메뉴', Menu],
];

/** 주요 메뉴 — 폭 700px 미만은 아래 탭, 이상은 왼쪽 메뉴(둘 다 그려 두고 cafe.css 가 하나만 보인다). 고른 탭 아이콘은 캐릭터 얼굴. */
export default function AppNav() {
  const pathname = usePathname();
  const { ch, theme } = useTheme();
  // null = 로딩 중(배지 숨김)
  const [lowCount, setLowCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const fetchLowCount = () => {
      fetch('/api/items', { cache: 'no-store' })
        .then(res => (res.ok ? res.json() : []))
        .then((data: Item[]) => {
          if (!cancelled && Array.isArray(data)) {
            setLowCount(data.filter(i => getStockStatus(i) === 'danger').length);
          }
        })
        .catch(() => {}); // 실패 시 배지만 생략 — 메뉴 자체는 정상 동작
    };
    fetchLowCount();
    // app/page.tsx와 동일한 갱신 패턴 — 30초 인터벌 + 탭 복귀 시 즉시
    const id = setInterval(fetchLowCount, 30_000);
    const onVisible = () => { if (document.visibilityState === 'visible') fetchLowCount(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [pathname]); // 경로 이동 시에도 재조회

  const badge = lowCount !== null && lowCount > 0 ? lowCount : null;
  const icon = (on: boolean, I: LucideIcon, s: number) =>
    ch && on
      // eslint-disable-next-line @next/next/no-img-element
      ? <img className="tb-face" src={ch.face} alt="" width={s + 6} height={s + 6} />
      : <I size={s} strokeWidth={2} aria-hidden="true" />;

  return (
    <>
      <nav className="tabbar" aria-label="주요 메뉴" data-char={ch ? theme : undefined}>
        {TABS.map(([href, label, I]) => {
          const on = pathname === href;
          return (
            <Link key={href} href={href} className="tb" aria-current={on ? 'page' : undefined}>
              <span className="tb-i">
                {icon(on, I, 22)}
                {href === '/dashboard' && badge !== null && <span className="tb-badge" aria-label={`부족 ${badge}개`}>{badge}</span>}
              </span>
              <span className="tb-l">{label}</span>
            </Link>
          );
        })}
      </nav>
      <aside className="side" aria-label="주요 메뉴">
        <div className="side-hd">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {ch && <img className="side-m" src={ch.img} alt="" width={40} height={40} />}
          <Logo />
        </div>
        <SideNav>
          {TABS.map(([href, label, I]) => (
            <SideNavItem
              key={href}
              href={href}
              label={label}
              icon={icon(pathname === href, I, 20)}
              isSelected={pathname === href}
              endContent={href === '/dashboard' && badge !== null ? <Badge variant="error" label={String(badge)} /> : undefined}
            />
          ))}
        </SideNav>
      </aside>
    </>
  );
}
