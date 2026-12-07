'use client';
import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Theme } from '@astryxdesign/core/theme';
import { LinkProvider } from '@astryxdesign/core/Link';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import koKR from '@astryxdesign/core/locales/ko-KR.generated.js';
import { THEMES, CHAR, type Character, type ThemeKey, type ThemeMode } from '@/lib/themes';

interface ThemeCtx {
  theme: ThemeKey;
  mode: ThemeMode;
  ch: Character | null; // 캐릭터 테마면 그 캐릭터, 기본이면 null
  setTheme: (t: ThemeKey) => void;
  setMode: (m: ThemeMode) => void;
  /** 저장됨 순간에 부른다 — 머리 카드 캐릭터가 뛰고 말풍선이 바뀐다. 고른 말버릇을 돌려주니 알림 앞머리에 그대로 쓴다(기본 테마는 null). */
  cheer: () => string | null;
}

const Ctx = createContext<ThemeCtx>({
  theme: 'default', mode: 'light', ch: null, setTheme: () => {}, setMode: () => {}, cheer: () => null,
});
const BubbleCtx = createContext<{ say: string; k: number } | null>(null);

const noop = () => () => {};
// 첫 페인트 전 스크립트(THEME_BOOT_SCRIPT)가 html 에 남긴 값. 서버에선 기본.
function readBoot(): { theme: ThemeKey; mode: ThemeMode } {
  if (typeof document === 'undefined') return { theme: 'default', mode: 'light' };
  const d = document.documentElement.dataset;
  const t = d.cafeTheme as ThemeKey | undefined;
  return { theme: t && t in CHAR ? t : 'default', mode: d.cafeMode === 'dark' ? 'dark' : 'light' };
}
function save(key: string, v: string) {
  try { localStorage.setItem(key, v); } catch { /* 저장 못 해도 이번 화면에는 적용 */ }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Theme 틀(data-astryx-theme)은 처음부터 저장값 — 첫 페인트 전 스크립트가 서버 HTML 의 틀에 같은 값을 걸어 둬서 맞는다.
  const [pref, setPref] = useState(readBoot);
  // 화면 부품에 주는 값은 서버와 같은 '기본·밝게'로 시작해 붙은 뒤 바꾼다(수화 불일치 방지).
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const [bubble, setBubble] = useState<{ say: string; k: number } | null>(null);

  const setTheme = useCallback((t: ThemeKey) => {
    setPref((p) => ({ ...p, theme: t }));
    save('cafe-theme', t);
    document.documentElement.dataset.cafeTheme = t;
  }, []);
  const setMode = useCallback((m: ThemeMode) => {
    setPref((p) => ({ ...p, mode: m }));
    save('cafe-mode', m);
    document.documentElement.dataset.cafeMode = m;
  }, []);
  const cheer = useCallback(() => {
    const c = CHAR[pref.theme];
    if (!c) return null;
    const say = c.says[Math.floor(Math.random() * c.says.length)];
    const k = Date.now();
    setBubble({ say, k });
    setTimeout(() => setBubble((b) => (b && b.k === k ? null : b)), 1400);
    return say;
  }, [pref.theme]);

  const theme = hydrated ? pref.theme : 'default';
  const mode = hydrated ? pref.mode : 'light';
  const value = useMemo(
    () => ({ theme, mode, ch: CHAR[theme], setTheme, setMode, cheer }),
    [theme, mode, setTheme, setMode, cheer],
  );

  // mode="system": 밝게/어둡게는 html 의 color-scheme(data-cafe-mode, app/cafe.css)이 정한다.
  // Theme 에 light/dark 를 직접 주면 서버 HTML 과 클래스가 달라 수화가 어긋난다.
  return (
    <Theme theme={THEMES[pref.theme]} mode="system">
      <InternationalizationProvider locale="ko-KR" messages={{ 'ko-KR': koKR }}>
        <LinkProvider component={Link}>
          <Ctx.Provider value={value}>
            <BubbleCtx.Provider value={bubble}>{children}</BubbleCtx.Provider>
          </Ctx.Provider>
        </LinkProvider>
      </InternationalizationProvider>
    </Theme>
  );
}

export function useTheme() {
  return useContext(Ctx);
}

/** 머리 카드용 — cheer() 가 띄운 말풍선(1.4초 뒤 null) */
export function useBubble() {
  return useContext(BubbleCtx);
}
