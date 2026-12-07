// 테마 정본 — Astryx defineTheme 토큰은 시안(~/.claude/design-preview/cafe-inventory-astryx/build/app.jsx) 값 그대로.
// [밝게, 어둡게] 쌍은 light-dark()가 되어 html 의 color-scheme(data-cafe-mode)을 따른다.
// 서버(layout 의 theme-css)와 브라우저(ThemeProvider)가 같이 읽으니 'use client' 를 붙이지 않는다.
import { defineTheme, type DefinedTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

export type ThemeKey = 'default' | 'usagi' | 'kuri';
export type ThemeMode = 'light' | 'dark';

export const THEME_LIST: [ThemeKey, string][] = [['default', '기본'], ['usagi', '우사기'], ['kuri', '쿠리만쥬']];

const FONT = "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', system-ui, sans-serif";
const JUA = `var(--font-jua), ${FONT}`; // next/font Jua(layout)가 html 에 거는 변수
const base = { '--font-family-body': FONT, '--size-element-lg': '44px' };

const defined: Record<ThemeKey, DefinedTheme> = {
  default: defineTheme({
    name: 'cafe', extends: neutralTheme,
    tokens: { ...base, '--font-family-heading': FONT,
      '--color-background-body': ['#ffffff', '#1b1b1b'], '--color-background-surface': ['#ffffff', '#1b1b1b'] },
  }),
  // 우사기: 크림 옐로 몸(#f7ebc8) · 분홍 볼·귀 안쪽(#f6bac2) · 검은 윤곽선. 주된 단추는 분홍 바탕에 윤곽선 색 글자.
  usagi: defineTheme({
    name: 'usagi', extends: neutralTheme,
    tokens: { ...base, '--font-family-heading': JUA,
      '--color-background-body': ['#fff9e6', '#24211b'],
      '--color-background-surface': ['#fffdf3', '#2c2821'],
      '--color-background-card': ['#fffdf3', '#2c2821'],
      '--color-background-popover': ['#fffdf3', '#2c2821'],
      '--color-background-muted': ['#f7ebc8', '#3a342a'],
      '--color-background-inverted': ['#2b2622', '#fff4d6'],
      '--color-accent': ['#f4a7b4', '#f4a7b4'],
      '--color-on-accent': ['#2b2622', '#2b2622'],
      '--color-accent-muted': ['#fbdbe0', '#5a3540'],
      '--color-text-accent': ['#a63d5e', '#f7b9c6'],
      '--color-icon-accent': ['#a63d5e', '#f7b9c6'],
      '--color-text-primary': ['#2b2622', '#fbf3da'],
      '--color-text-secondary': ['#6b5f4e', '#c9bc9d'],
      '--color-icon-primary': ['#2b2622', '#fbf3da'],
      '--color-icon-secondary': ['#6b5f4e', '#c9bc9d'],
      '--color-border': ['#eadcb2', '#4a4336'],
      '--color-border-emphasized': ['#d8c592', '#5e5544'],
      '--focus-outline-color': ['#a63d5e', '#f7b9c6'],
      '--radius-element': '14px', '--radius-container': '20px' },
  }),
  // 쿠리만쥬: 밤만주 — 옅은 크림 몸(#fce4c0) · 둥근 갈색 윗면(#90664e) · 분홍 볼. 주된 단추는 구운 갈색.
  kuri: defineTheme({
    name: 'kuri', extends: neutralTheme,
    tokens: { ...base, '--font-family-heading': JUA,
      '--color-background-body': ['#fdf3e1', '#21170f'],
      '--color-background-surface': ['#fff9ee', '#2a1d14'],
      '--color-background-card': ['#fff9ee', '#2a1d14'],
      '--color-background-popover': ['#fff9ee', '#2a1d14'],
      '--color-background-muted': ['#f6e1be', '#3a2a1e'],
      '--color-background-inverted': ['#3a2416', '#fce4c0'],
      '--color-accent': ['#7e553d', '#d9a37a'],
      '--color-on-accent': ['#ffffff', '#21170f'],
      '--color-accent-muted': ['#f2d2b0', '#4d3624'],
      '--color-text-accent': ['#7e553d', '#e2b48e'],
      '--color-icon-accent': ['#7e553d', '#e2b48e'],
      '--color-text-primary': ['#3a2416', '#fcebd0'],
      '--color-text-secondary': ['#7a5a43', '#cdb08e'],
      '--color-icon-primary': ['#3a2416', '#fcebd0'],
      '--color-icon-secondary': ['#7a5a43', '#cdb08e'],
      '--color-border': ['#ead2ab', '#4a3626'],
      '--color-border-emphasized': ['#d6b88a', '#604634'],
      '--focus-outline-color': ['#7e553d', '#e2b48e'],
      '--radius-element': '14px', '--radius-container': '20px' },
  }),
};

// 테마 CSS 는 서버가 <style> 로 미리 그린다(lib/theme-css.ts) — 그래야 첫 화면부터 저장된 테마 색이 나온다.
// __built 는 Astryx 공개 타입의 '이미 CSS 가 있다' 표시: 브라우저에서 같은 CSS 를 또 만들어 넣지 않게 한다.
export const RAW_THEMES = defined;
export const THEMES: Record<ThemeKey, DefinedTheme> = {
  default: { ...defined.default, __built: true },
  usagi: { ...defined.usagi, __built: true },
  kuri: { ...defined.kuri, __built: true },
};

export interface Character {
  name: string;
  img: string;   // 큰 그림(머리 카드·빈 상태·옆 메뉴)
  face: string;  // 얼굴만(고른 탭 아이콘)
  react?: string; // 저장 알림 얼굴(없으면 img)
  says: string[]; // 말버릇 — 탭하면 다음 것, 저장되면 무작위 하나
}

// 캐릭터별 장식 — 기본 테마는 캐릭터 없음(null)
export const CHAR: Record<ThemeKey, Character | null> = {
  default: null,
  usagi: { name: '우사기', img: '/themes/usagi.webp', face: '/themes/usagi-face.webp', says: ['야하!', '우라!', '푸루야!'] },
  kuri: { name: '쿠리만쥬', img: '/themes/kuri.webp', face: '/themes/kuri-face.webp', react: '/themes/kuri-drink.webp', says: ['하—앗', '하—앗…'] },
};

// 첫 페인트 전 스크립트 — layout 이 ThemeProvider 의 첫 자식으로 넣는다(그래야 parentElement 가 Theme 틀).
// 저장 키·옛 값 정리는 여기 한 곳: 옛 '다크' 테마는 기본+어둡게, 핑크·베이커리·이상값은 기본.
// 서버 HTML 의 Theme 틀은 기본(cafe)으로 그려지니, 붙기 전에 틀과 html 에 저장된 테마를 걸어 색 깜빡임을 막는다.
const NAMES = Object.fromEntries(Object.entries(defined).map(([k, t]) => [k, t.name]));
export const THEME_BOOT_SCRIPT = `(function(){var t,m;try{var s=localStorage;t=s.getItem('cafe-theme');m=s.getItem('cafe-mode');
if(t==='dark'&&!m)m='dark';if(t!=='usagi'&&t!=='kuri')t='default';if(m!=='dark')m='light';
s.setItem('cafe-theme',t);s.setItem('cafe-mode',m);}catch(e){t=t==='usagi'||t==='kuri'?t:'default';m=m==='dark'?m:'light';}
var n=${JSON.stringify(NAMES)}[t],d=document.documentElement,w=document.currentScript&&document.currentScript.parentElement;
d.setAttribute('data-cafe-theme',t);d.setAttribute('data-cafe-mode',m);d.setAttribute('data-astryx-theme',n);
if(w&&w.hasAttribute('data-astryx-theme'))w.setAttribute('data-astryx-theme',n);})();`;
