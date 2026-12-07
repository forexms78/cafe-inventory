'use client';
import { useState, type ReactNode } from 'react';
import { useBubble, useTheme } from './ThemeProvider';

/** 디저트39 로고. 어둡게에서는 cafe.css 가 뒤집는다. small = 화면 머리 오른쪽용(20px) */
export function Logo({ small, alt = 'DESSERT39' }: { small?: boolean; alt?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={small ? 'logo-img logo-s' : 'logo-img'} src="/brand/dessert39-logo.svg" alt={alt} width={270} height={73} />;
}

/**
 * 화면 머리. 캐릭터 테마면 캐릭터 카드(큰 캐릭터 · 말버릇 말풍선 · 탭하면 다음 말버릇 · cheer() 때 점프),
 * 기본 테마면 제목 줄. children 은 제목 자리(h1 등), end 는 오른쪽 자리(단추·로고).
 */
export function CharacterCard({ children, end }: { children: ReactNode; end?: ReactNode }) {
  const { ch, theme } = useTheme();
  const bubble = useBubble();
  const [n, setN] = useState(0);
  if (!ch) {
    return (
      <header className="hd">
        <div className="hd-tx">{children}</div>
        {end}
      </header>
    );
  }
  const say = bubble?.say ?? ch.says[n % ch.says.length];
  return (
    <header className="hero" data-char={theme}>
      <span className="hero-cap" aria-hidden="true" />
      <div className="hero-in">
        <button
          type="button"
          key={`${theme}-${bubble?.k ?? 0}`}
          className={bubble ? 'hero-m is-jump' : 'hero-m'}
          onClick={() => setN(n + 1)}
          aria-label={`${ch.name} 한마디 더 듣기`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ch.img} alt="" width={100} height={100} />
        </button>
        <div className="hero-tx">
          <span className="hero-say" key={`${say}${bubble?.k ?? n}`}>{say}</span>
          {children}
        </div>
        {end}
      </div>
    </header>
  );
}

/** 현황·기록·메뉴 머리 — 제목 + 오른쪽 작은 로고 */
export function PageHead({ title }: { title: string }) {
  return (
    <CharacterCard end={<Logo small />}>
      <h1 className="hd-t">{title}</h1>
    </CharacterCard>
  );
}
