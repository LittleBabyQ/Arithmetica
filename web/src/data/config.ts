/** 数值配置：所有可调参数集中在这里，禁止散落在逻辑里。 */

/**
 * 27 轮目标（9 卷 × 3 轮：命题一 / 命题二 / 悖论）。
 * 这是占位曲线，等真人试玩后再调；改动只改这一处。
 */
const TARGETS: readonly number[] = [
  // 第一卷
  240, 350, 500,
  // 第二卷
  700, 900, 1200,
  // 第三卷
  1600, 2100, 2800,
  // 第四卷
  3600, 4600, 6000,
  // 第五卷
  7800, 10000, 13000,
  // 第六卷
  17000, 22000, 28000,
  // 第七卷
  36000, 47000, 60000,
  // 第八卷
  78000, 100000, 130000,
  // 第九卷
  170000, 220000, 300000,
];

export const CONFIG = {
  /** 数字牌取值范围 0..9 */
  digits: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const,
  /** 初始牌库：每个数字 4 张，共 40 张 */
  initialCopiesPerDigit: 4,
  /** 牌库容量范围 */
  deckMin: 25,
  deckMax: 60,

  /** 手牌上限 */
  handLimit: 8,
  /** 单次出牌上限 */
  playLimit: 5,
  /** 单次弃牌上限 */
  maxDiscardPerAction: 5,

  /** 每轮出牌次数 */
  playsPerRound: 4,
  /** 每轮弃牌次数 */
  discardsPerRound: 2,

  /** 初始金币 */
  startingGold: 4,
  /** 定理槽位 */
  theoremSlots: 5,

  /** 商店 */
  shop: {
    theoremOffers: 3,
    operatorOffers: 2,
    refreshCost: 2,
  },

  /** 每轮胜利奖励：固定 + 剩余出牌次数 × 单价 */
  reward: {
    base: 5,
    perRemainingPlay: 1,
  },

  /** 27 轮目标分数 */
  targets: TARGETS,
  /** 一卷的轮数：命题一、命题二、悖论 */
  chapterSize: 3,
  /** 一卷内的三个位置名称 */
  roundNames: ['命题一', '命题二', '悖论'] as const,

  /** 存档 */
  save: {
    key: 'arithmetica.save.v2',
    version: 2,
  },
} as const;

/** 轮次总数（27） */
export const ROUND_COUNT = CONFIG.targets.length;
/** 卷数（9） */
export const CHAPTER_COUNT = Math.ceil(ROUND_COUNT / CONFIG.chapterSize);

/** 第 round 轮（1 起）的目标分数 */
export function targetOf(round: number): number {
  const t = CONFIG.targets[round - 1];
  if (t === undefined) throw new Error(`轮次越界：${round}`);
  return t;
}

/** 第 round 轮属于第几卷（1 起） */
export function chapterOf(round: number): number {
  return Math.ceil(round / CONFIG.chapterSize);
}

/** 第 round 轮在本卷中的位置（1..3） */
export function roundInChapter(round: number): number {
  return ((round - 1) % CONFIG.chapterSize) + 1;
}

/** 是否是悖论轮（每卷第 3 轮） */
export function isBossRound(round: number): boolean {
  return roundInChapter(round) === CONFIG.chapterSize;
}

/** 本轮的位置名称：命题一 / 命题二 / 悖论 */
export function roundNameOf(round: number): string {
  return CONFIG.roundNames[roundInChapter(round) - 1] ?? '命题';
}

const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

/** 阿拉伯数字 → 中文数字（1..99 足够用） */
export function cnNumber(n: number): string {
  if (n <= 10) return CN[n] ?? String(n);
  if (n < 20) return `十${CN[n - 10] ?? ''}`;
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return `${CN[tens] ?? ''}十${ones === 0 ? '' : CN[ones] ?? ''}`;
}

/** 「第三卷 · 命题二」这样的完整标签 */
export function roundLabel(round: number): string {
  return `第${cnNumber(chapterOf(round))}卷 · ${roundNameOf(round)}`;
}

/** 出售定理的返还金币：floor(价格/2)，至少 1 */
export function sellPriceOf(price: number): number {
  return Math.max(1, Math.floor(price / 2));
}

/** 本轮胜利奖励 */
export function roundReward(playsLeft: number): number {
  return CONFIG.reward.base + Math.max(0, playsLeft) * CONFIG.reward.perRemainingPlay;
}
