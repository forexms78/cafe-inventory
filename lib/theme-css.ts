// 테마 CSS 를 서버에서 한 번 만든다(layout 이 <head> 에 <style> 로 넣는다). 층 이름은 Astryx Theme 가 브라우저에서 넣는 것과 같다.
import { generateThemeCSS } from '@astryxdesign/core/theme';
import { RAW_THEMES } from './themes';

// 첫 줄 층 순서는 app/globals.css 첫 줄과 같아야 한다 — 이 <style> 이 먼저 읽히면 순서가 여기서 정해진다.
const LAYERS = '@layer reset, theme, base, astryx-base, astryx-theme, components, utilities;\n';

export const themeCss = LAYERS + Object.values(RAW_THEMES)
  .map((t) => {
    const { prose, component } = generateThemeCSS(t);
    return `${prose ? `@layer reset {\n${prose}\n}\n` : ''}${component ? `@layer astryx-theme {\n${component}\n}\n` : ''}`;
  })
  .join('');
