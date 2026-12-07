'use client';
import { useState } from 'react';
import { Toaster } from 'sonner';
import { Theme } from '@astryxdesign/core/theme';
import { THEMES } from '@/lib/themes';
import { useTheme } from './ThemeProvider';

/**
 * 알림 앞머리 — 캐릭터 얼굴 + 말버릇. 기본 테마면 아무것도 안 그린다.
 * toast.success 에는 저절로 붙고, 일반 toast() 에는 { icon: <ToastChar say={cheer()} /> } 로 붙인다.
 */
export function ToastChar({ say }: { say?: string | null }) {
  const { ch } = useTheme();
  const [s] = useState(() => say ?? (ch ? ch.says[Math.floor(Math.random() * ch.says.length)] : null));
  if (!ch) return null;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="toast-face" src={ch.react ?? ch.img} alt="" width={34} height={34} />
      {s && <b className="toast-say">{s}</b>}
    </>
  );
}

/** sonner 를 시안 알림 모양으로 — 지금 테마의 반대 밝기(밝게면 어두운 알림), 실패는 빨강. 자리는 cafe.css 의 --cf-toast-bottom. */
export function CafeToaster() {
  const { theme, mode } = useTheme();
  return (
    <Theme theme={THEMES[theme]} mode={mode === 'dark' ? 'light' : 'dark'}>
      <Toaster
        position="bottom-center"
        offset={{ bottom: 'var(--cf-toast-bottom)' }}
        mobileOffset={{ bottom: 'var(--cf-toast-bottom)', left: 12, right: 12 }}
        closeButton
        icons={{ success: <ToastChar />, error: <></> }}
        toastOptions={{
          unstyled: true,
          closeButtonAriaLabel: '알림 닫기',
          classNames: {
            toast: 'cf-toast',
            icon: 'cf-toast-i',
            content: 'cf-toast-c',
            closeButton: 'cf-toast-x',
            description: 'cf-toast-d',
            actionButton: 'cf-toast-act',
            cancelButton: 'cf-toast-act',
            error: 'cf-toast-err',
          },
        }}
      />
    </Theme>
  );
}
