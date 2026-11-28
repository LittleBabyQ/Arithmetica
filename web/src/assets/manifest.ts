/**
 * 素材登记表 —— 全部素材的单一入口。
 *
 * 现在所有素材都是「程序化占位」：卡牌用排版、图标用数学符号、背景用 CSS 渐变、
 * 音效用 WebAudio 合成。你以后把真实素材放进来时，只需要：
 *   1) 把文件放到 public/assets/ 下的约定路径（见下表 path）；
 *   2) 把下面 ASSET_MODE 改成 'file'（或只改某个条目的 mode）；
 *   3) 无需改动任何游戏逻辑代码。
 */

export type AssetMode = 'placeholder' | 'file';

/** 全局开关：素材文件是否就位。素材到齐后改为 'file'。 */
export const ASSET_MODE: AssetMode = 'file';

/**
 * 图标素材（牌型/定理/算符/界面小图标）的开关。
 * 打开后按 assets/icons/<key>.svg（或 .png）加载；缺文件会自动回退到符号占位。
 * 键名 = data/*.ts 里的 icon 字段，例如 prime_faith / geometric / increment。
 */
export const ICON_MODE: AssetMode = 'file';

export function iconPath(key: string): string {
  return `assets/icons/${key}.svg`;
}

export interface ImageSpec {
  /** 相对 public 的路径 */
  readonly path: string;
  /** 建议尺寸与格式，写给人看 */
  readonly spec: string;
  readonly note: string;
  /** 单条覆盖全局开关（可选） */
  readonly mode?: AssetMode;
}

export interface AudioSpec {
  readonly path: string;
  readonly note: string;
  readonly mode?: AssetMode;
}

export const IMAGE_ASSETS = {
  'bg.table': {
    path: 'assets/fresh/bg/table.webp',
    spec: '1920×1080 或无缝平铺 512×512 PNG/WebP',
    note: '牌桌背景（深墨绿底纹）',
  },
  'bg.paper': {
    path: 'assets/fresh/bg/paper.webp',
    spec: '无缝平铺 512×512',
    note: '象牙色纸纹（面板/卡片底）',
  },
  'bg.table-mobile': {
    path: 'assets/fresh/bg/table-mobile.webp',
    spec: '1080×1920',
    note: '手机竖版背景',
  },
  'title.logo': {
    path: 'assets/fresh/brand/logo.webp',
    spec: '透明背景 PNG，建议 1200×400',
    note: '标题页 logo（数术 / ARITHMETICA）',
  },
  'title.art': {
    path: 'assets/fresh/brand/title-art.webp',
    spec: '建议 1600×1000',
    note: '标题页主视觉',
  },
  'card.back': {
    path: 'assets/fresh/cards/back.webp',
    spec: '300×420 PNG',
    note: '牌背',
  },
  'card.face': {
    path: 'assets/fresh/cards/face.webp',
    spec: '300×420 PNG，中间留空给数字',
    note: '牌面底图（所有数字牌共用）',
  },
  'store.icon': {
    path: 'assets/store/icon-512.png',
    spec: '512×512 PNG',
    note: '应用图标（商店/TapTap 用，网页版暂时不显示）',
  },
} as const satisfies Record<string, ImageSpec>;

/** 数字牌面：0–9 各一张可选素材；未提供时用排版数字 */
export const DIGIT_CARD_ASSETS: readonly ImageSpec[] = Array.from({ length: 10 }, (_, v) => ({
  path: `assets/fresh/cards/digit-${v}.webp`,
  spec: '300×420 PNG，透明或象牙底',
  note: `数字 ${v} 的牌面插画（可选，替换排版数字）`,
}));

export const AUDIO_ASSETS = {
  'sfx.select': { path: 'assets/fresh/audio/select.mp3', note: '选牌' },
  'sfx.deselect': { path: 'assets/fresh/audio/deselect.mp3', note: '取消选牌' },
  'sfx.play': { path: 'assets/fresh/audio/play.mp3', note: '出牌' },
  'sfx.discard': { path: 'assets/fresh/audio/discard.mp3', note: '弃牌' },
  'sfx.count': { path: 'assets/fresh/audio/count.mp3', note: '计分跳动（每个数字一下）' },
  'sfx.coin': { path: 'assets/fresh/audio/coin.mp3', note: '金币' },
  'sfx.clear': { path: 'assets/fresh/audio/round-clear.mp3', note: '达标' },
  'sfx.fail': { path: 'assets/fresh/audio/fail.mp3', note: '失败' },
  'sfx.shop': { path: 'assets/fresh/audio/shop.mp3', note: '进入商店' },
  'bgm.main': { path: 'assets/fresh/audio/bgm-main.mp3', note: '主循环 BGM（可循环）' },
  'bgm.shop': { path: 'assets/fresh/audio/bgm-shop.mp3', note: '商店 BGM（可循环）' },
  'bgm.boss': { path: 'assets/fresh/audio/boss.mp3', note: '悖论轮 BGM（可循环）' },
} as const satisfies Record<string, AudioSpec>;

export type ImageKey = keyof typeof IMAGE_ASSETS;
export type AudioKey = keyof typeof AUDIO_ASSETS;

/** 把相对路径解析成可用的 URL。
 *  public/ 下的文件始终从站点根提供，所以用 document.baseURI 推算部署根目录，
 *  这样既支持子域名根路径部署，也支持子目录部署。 */
export function assetUrl(path: string): string {
  const cleaned = path.replace(/^\//, '');
  if (typeof document !== 'undefined' && document.baseURI) {
    try {
      const base = new URL('.', document.baseURI).pathname;
      return `${base.replace(/\/$/, '')}/${cleaned}`;
    } catch {
      /* 回退到绝对路径 */
    }
  }
  return `/${cleaned}`;
}

export function imageModeOf(spec: ImageSpec): AssetMode {
  return spec.mode ?? ASSET_MODE;
}

export function audioModeOf(spec: AudioSpec): AssetMode {
  return spec.mode ?? ASSET_MODE;
}
