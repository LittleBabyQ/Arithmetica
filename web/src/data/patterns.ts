import type { PatternId } from '../core/types';

export interface PatternDef {
  readonly id: PatternId;
  readonly name: string;
  /** 精确条件说明（图鉴用） */
  readonly condition: string;
  /** 基础倍率（展示用，实际成长在引擎中） */
  readonly base: number;
  /** 示例，按出牌顺序书写 */
  readonly example: string;
  /** 是否与顺序无关 */
  readonly orderFree: boolean;
  /** 图标键 */
  readonly icon: string;
}

export const PATTERNS: readonly PatternDef[] = [
  {
    id: 'single',
    name: '单数',
    condition: '出 1 张牌。',
    base: 1,
    example: '9',
    orderFree: true,
    icon: 'single',
  },
  {
    id: 'pair',
    name: '对子',
    condition: '出 2 张，数字相同。',
    base: 2,
    example: '6, 6',
    orderFree: true,
    icon: 'pair',
  },
  {
    id: 'same',
    name: '同数',
    condition: '出 3 张及以上，数字全部相同。',
    base: 4,
    example: '4, 4, 4',
    orderFree: true,
    icon: 'same',
  },
  {
    id: 'parity',
    name: '奇偶',
    condition: '出 3 张及以上，全部为奇数或全部为偶数；0 属于偶数。',
    base: 2,
    example: '2, 6, 8',
    orderFree: true,
    icon: 'parity',
  },
  {
    id: 'prime',
    name: '质数',
    condition: '出 3 张及以上，每张都属于 {2,3,5,7}；允许重复。',
    base: 3,
    example: '2, 5, 7',
    orderFree: true,
    icon: 'prime',
  },
  {
    id: 'divisible',
    name: '整除',
    condition: '出 3 张及以上，全部为正整数、互不相同，最小值 m ≥ 2，每张都能被 m 整除。',
    base: 3,
    example: '3, 6, 9',
    orderFree: true,
    icon: 'divisible',
  },
  {
    id: 'consecutive',
    name: '连续',
    condition: '出 3 张及以上，相邻差恒为 +1 或恒为 −1（「循环数轴」允许 8,9,0,1 这类循环）。',
    base: 4,
    example: '4, 5, 6, 7',
    orderFree: false,
    icon: 'consecutive',
  },
  {
    id: 'arithmetic',
    name: '等差',
    condition: '出 3 张及以上，相邻差恒为同一整数且 |差| ≥ 2。',
    base: 4,
    example: '1, 4, 7',
    orderFree: false,
    icon: 'arithmetic',
  },
  {
    id: 'geometric',
    name: '等比',
    condition: '出 3 张及以上，全部为正数、公比恒定且不为 1（允许递减与分数公比）。',
    base: 5,
    example: '2, 4, 8',
    orderFree: false,
    icon: 'geometric',
  },
  {
    id: 'sum',
    name: '和式',
    condition: '出 3 张，前两张之和等于第三张（「加法重构」放宽为 3～5 张、前 n−1 张之和等于末张）。',
    base: 4,
    example: '3, 5, 8',
    orderFree: false,
    icon: 'sum',
  },
  {
    id: 'product',
    name: '积式',
    condition: '出 3 张，前两张均 ≥ 2，且前两张之积等于第三张。',
    base: 5,
    example: '2, 3, 6',
    orderFree: false,
    icon: 'product',
  },
  {
    id: 'recurrence',
    name: '递推',
    condition: '出 4 张及以上，从第三张起每张等于前两张之和，且至少出现两个不同数字。',
    base: 7,
    example: '1, 2, 3, 5, 8',
    orderFree: false,
    icon: 'recurrence',
  },
  {
    id: 'congruent',
    name: '同余',
    condition: '出 3 张及以上，数字除以 3 的余数全部相同，允许重复（需「模数世界」解锁）。',
    base: 3,
    example: '2, 5, 8',
    orderFree: true,
    icon: 'modulo',
  },
];

export const PATTERN_BY_ID: Readonly<Record<PatternId, PatternDef>> = Object.fromEntries(
  PATTERNS.map((p) => [p.id, p]),
) as Record<PatternId, PatternDef>;

export function patternName(id: PatternId): string {
  return PATTERN_BY_ID[id].name;
}
