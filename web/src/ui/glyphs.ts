/**
 * 图标占位：用数学符号/几何字符代替真实图标。
 * 素材到位后，这层会被 manifest 里的真实图片替换（见 ui/asset.ts）。
 * 键名与 data/* 里的 icon 字段一致。
 */
const GLYPHS: Record<string, string> = {
  // 牌型
  single: '●',
  pair: '◍',
  same: '⬤',
  parity: '◐',
  prime: '△',
  divisible: '⊘',
  consecutive: '⋯',
  arithmetic: '＋',
  geometric: '⬈',
  sum: '∑',
  product: '∏',
  recurrence: '∞',
  congruent: '≡',
  // 算符
  increment: '＋',
  decrement: '－',
  duplicate: '⧉',
  eliminate: '⌫',
  invert: '⇋',
  transform: '⇄',
  // 定理
  zero: '○',
  six: '⚅',
  even: '⊙',
  chain: '⌇',
  cycle: '↻',
  redefine: '≝',
  multi: '⁂',
  modulo: '≡',
  rebuild: '⊕',
  infinite: '∞',
  sixth: 'Ⅵ',
  reverse: '↺',
  delay: '⧗',
  unique: '★',
  induction: 'Σ',
  small: '·',
  // 通用
  coin: '◉',
  deck: '▤',
  info: 'ⓘ',
  pause: '❙❙',
  close: '✕',
  sound: '♪',
  mute: '✕♪',
};

export function glyphOf(key: string): string {
  return GLYPHS[key] ?? '◆';
}

/** 生成图标的占位节点 */
export function iconEl(key: string, className = 'glyph'): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = className;
  span.setAttribute('aria-hidden', 'true');
  span.textContent = glyphOf(key);
  return span;
}
