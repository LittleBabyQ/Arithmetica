import type { TheoremId } from '../core/types';

export interface TheoremDef {
  readonly id: TheoremId;
  readonly name: string;
  readonly price: number;
  /** 界面展示的精确效果说明，必须与规则引擎行为一致 */
  readonly text: string;
  /** 图鉴/商店图标键，具体 SVG 在 ui/icons.ts 中定义 */
  readonly icon: string;
}

/** 20 种定理（P0 全量）。顺序即图鉴顺序。 */
export const THEOREMS: readonly TheoremDef[] = [
  {
    id: 'prime_faith',
    name: '质数信仰',
    price: 5,
    text: '每张实际数字属于 2、3、5、7 的出牌，额外 +15 点数。不受「重新定义」影响。',
    icon: 'prime',
  },
  {
    id: 'zero_power',
    name: '虚无之力',
    price: 5,
    text: '每张实际数字为 0 的出牌，加算倍率 +6。',
    icon: 'zero',
  },
  {
    id: 'perfect_six',
    name: '完美数字',
    price: 4,
    text: '每张实际数字为 6 的出牌，额外 +30 点数。',
    icon: 'six',
  },
  {
    id: 'even_double',
    name: '双数效应',
    price: 5,
    text: '每张偶数牌（含 0）自身的基础点数翻倍；不翻倍其他定理加的点数。',
    icon: 'even',
  },
  {
    id: 'exponential',
    name: '指数增长',
    price: 6,
    text: '匹配等比时，最终倍率 ×3。',
    icon: 'geometric',
  },
  {
    id: 'recurrence_beauty',
    name: '递推之美',
    price: 6,
    text: '匹配递推时，最终倍率乘以 2^(出牌张数−3)。',
    icon: 'recurrence',
  },
  {
    id: 'long_chain',
    name: '长链效应',
    price: 5,
    text: '有效出牌恰好 5 张时，最终倍率 ×2。',
    icon: 'chain',
  },
  {
    id: 'simplicity',
    name: '大道至简',
    price: 5,
    text: '自购买起，每次有效出牌匹配和式后，下一次起和式基础倍率永久 +1；本次仍用旧倍率。',
    icon: 'sum',
  },
  {
    id: 'cyclic_axis',
    name: '循环数轴',
    price: 4,
    text: '连续牌型额外允许按 mod 10 恒定 +1 或 −1 的循环序列（如 8,9,0,1）。',
    icon: 'cycle',
  },
  {
    id: 'redefine',
    name: '重新定义',
    price: 4,
    text: '质数牌型的允许集合额外包含 1。',
    icon: 'redefine',
  },
  {
    id: 'multi_proof',
    name: '多元证明',
    price: 5,
    text: '取消额外证明 +2 的上限。',
    icon: 'multi',
  },
  {
    id: 'modulo_world',
    name: '模数世界',
    price: 4,
    text: '解锁「同余」牌型：≥3 张数字除以 3 余数均相同，允许重复，基础倍率 3。',
    icon: 'modulo',
  },
  {
    id: 'sum_rebuild',
    name: '加法重构',
    price: 5,
    text: '和式允许 3～5 张：前 n−1 张之和等于最后一张；与第六元素同装时和式仍最多 5 张。',
    icon: 'rebuild',
  },
  {
    id: 'infinite_set',
    name: '无限集合',
    price: 5,
    text: '手牌上限 +2（购买后的下一轮立即生效）；不增加弃牌上限。',
    icon: 'infinite',
  },
  {
    id: 'sixth_element',
    name: '第六元素',
    price: 5,
    text: '单次出牌上限 +1（可出 6 张）；不增加弃牌上限。',
    icon: 'sixth',
  },
  {
    id: 'reverse',
    name: '逆向推导',
    price: 4,
    text: '每轮增加 1 次免费弃牌机会，优先消耗免费次数。',
    icon: 'reverse',
  },
  {
    id: 'delayed',
    name: '延迟满足',
    price: 4,
    text: '每次成功弃牌累积 +2 加算倍率；下一次有效出牌消耗全部累积值；轮末清零。',
    icon: 'delay',
  },
  {
    id: 'unique_solution',
    name: '唯一解',
    price: 5,
    text: '出牌前仅剩 1 次出牌机会时，最终倍率 ×4。',
    icon: 'unique',
  },
  {
    id: 'induction',
    name: '数学归纳法',
    price: 5,
    text: '同一主牌型连续打出时，加算倍率每次额外 +2（第 1 次 +0，第 2 次 +2，第 3 次 +4）；更换主牌型或进入新轮清零。弃牌不打断。',
    icon: 'induction',
  },
  {
    id: 'small_is_beautiful',
    name: '微数之美',
    price: 4,
    text: '每张实际数字为 0、1、2、3 的出牌，额外 +10 点数。',
    icon: 'small',
  },
];

export const THEOREM_BY_ID: Readonly<Record<TheoremId, TheoremDef>> = Object.fromEntries(
  THEOREMS.map((t) => [t.id, t]),
) as Record<TheoremId, TheoremDef>;
