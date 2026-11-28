import {
  DIGIT_CARD_ASSETS,
  ICON_MODE,
  IMAGE_ASSETS,
  assetUrl,
  iconPath,
  imageModeOf,
  type ImageKey,
} from '../assets/manifest';
import { glyphOf } from './glyphs';

const CSS_VAR_BY_KEY: Partial<Record<ImageKey, string>> = {
  'bg.table': '--img-bg-table',
  'bg.table-mobile': '--img-bg-table-mobile',
  'bg.paper': '--img-bg-paper',
  'title.logo': '--img-title-logo',
  'title.art': '--img-title-art',
  'card.face': '--img-card-face',
  'card.back': '--img-card-back',
  'store.icon': '--img-store-icon',
};

/** 哪些数字有专属牌面图（启动时填充） */
const digitAvailability: boolean[] = new Array(10).fill(false);

/** 这个数字有没有专属牌面插画（有的话就不再叠加排版数字） */
export function hasDigitArt(value: number): boolean {
  return digitAvailability[value] ?? false;
}

/**
 * 启动时调用一次：素材文件就位时，把图片地址写进 CSS 变量。
 * CSS 里全部写成 var(--img-xxx, none)，因此没有素材时页面完全正常。
 */
export function applyImageAssets(): void {
  const root = document.documentElement;
  for (const [key, spec] of Object.entries(IMAGE_ASSETS) as [ImageKey, (typeof IMAGE_ASSETS)[ImageKey]][]) {
    const cssVar = CSS_VAR_BY_KEY[key];
    if (!cssVar) continue;
    root.style.setProperty(cssVar, imageModeOf(spec) === 'file' ? `url("${assetUrl(spec.path)}")` : 'none');
  }

  DIGIT_CARD_ASSETS.forEach((spec, digit) => {
    const active = imageModeOf(spec) === 'file';
    digitAvailability[digit] = active;
    root.style.setProperty(
      `--img-digit-${digit}`,
      active ? `url("${assetUrl(spec.path)}")` : 'none',
    );
  });

  // logo 就位时隐藏文字版标题
  if (imageModeOf(IMAGE_ASSETS['title.logo']) === 'file') {
    root.classList.add('has-logo');
  }
}

/**
 * 图标：图标文件开关打开时用 <img>，加载失败自动回退到符号占位。
 * 现在恒为符号占位，视觉上是"数学期刊"风格的字符标记。
 */
export function makeIcon(key: string, className = 'icon'): HTMLElement {
  if (ICON_MODE === 'file') {
    const img = document.createElement('img');
    img.className = `${className} icon-img`;
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.src = assetUrl(iconPath(key));
    img.addEventListener(
      'error',
      () => {
        const fallback = document.createElement('span');
        fallback.className = `${className} glyph`;
        fallback.setAttribute('aria-hidden', 'true');
        fallback.textContent = glyphOf(key);
        img.replaceWith(fallback);
      },
      { once: true },
    );
    return img;
  }

  const span = document.createElement('span');
  span.className = `${className} glyph`;
  span.setAttribute('aria-hidden', 'true');
  span.textContent = glyphOf(key);
  return span;
}
