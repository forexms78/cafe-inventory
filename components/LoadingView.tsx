'use client';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { useTheme } from './ThemeProvider';

/**
 * 불러오는 동안 보이는 화면. 캐릭터 테마면 그 캐릭터가 기다리는 모습 + 짧은 말, 그 아래 화면 모양 스켈레톤.
 * sum = 위에 숫자 상자 4칸(현황·기록). 움직임은 cafe.css 의 .ld-* 가 그리고 reduced-motion 이면 멈춘다.
 */
export default function LoadingView({ sum }: { sum?: boolean }) {
  const { ch, theme } = useTheme();
  const say = ch ? ch.says[ch.says.length - 1] : null;
  return (
    <div className="ld" role="status" aria-busy="true" data-char={theme}>
      <span className="ld-sr">불러오는 중</span>
      {ch && (
        <div className="ld-ch" aria-hidden="true">
          <span className="ld-pic">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ch.img} alt="" width={72} height={72} />
          </span>
          <span className="ld-say">{say} 불러오는 중</span>
        </div>
      )}
      <div aria-hidden="true">
        {sum && (
          <div className="sum">
            {[0, 1, 2, 3].map(n => <Skeleton key={n} width="100%" height={68} index={n} />)}
          </div>
        )}
        <div className="ld-rows">
          {[0, 1, 2, 3, 4].map(n => (
            <div key={n} className="ld-row">
              <Skeleton width={n % 2 ? '46%' : '58%'} height={16} index={n} />
              <Skeleton width={56} height={16} index={n} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
