import type { Metadata } from "next";
import { Jua } from "next/font/google";
// Pretendard(동적 서브셋 — 화면에 나온 글자 묶음만 내려받는다). seoa-erp 와 같은 방식.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import AppNav from "@/components/AppNav";
import { CafeToaster } from "@/components/CafeToaster";
import { THEME_BOOT_SCRIPT } from "@/lib/themes";
import { themeCss } from "@/lib/theme-css";
import "./globals.css";
import "./cafe.css";

// 캐릭터 테마 제목·말풍선 글꼴(lib/themes 의 --font-family-heading 이 var(--font-jua) 를 쓴다)
const jua = Jua({
  variable: "--font-jua",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: '재고 관리',
  description: '디저트39 신사역점 재고관리',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: '재고관리',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning className={`${jua.variable} h-full`}>
      <head>
        {/* 세 테마의 Astryx 토큰 CSS — 서버가 미리 그려 첫 화면부터 저장된 테마 색이 나온다 */}
        <style dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          {/* 첫 페인트 전 테마 적용 — 반드시 ThemeProvider 의 첫 자식(Theme 틀 안)이어야 한다 */}
          <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
          <div className="app-main">{children}</div>
          <AppNav />
          <CafeToaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
