import type { OperatorId } from '../core/types';

export interface OperatorDef {
  readonly id: OperatorId;
  readonly name: string;
  readonly price: number;
  readonly text: string;
  /** 是否需要在确认时再选一个 0–9 的目标值（只有「转化」需要） */
  readonly needsValue: boolean;
  readonly icon: string;
}

/** 6 种算符（P0 全量）。price 为基础价，重复购买时按裁决 R6 递增。 */
export const OPERATORS: readonly OperatorDef[] = [
  {
    id: 'increment',
    name: '增量',
    price: 2,
    text: '把一张牌的数字 +1（原数字需 ≤ 8）。',
    needsValue: false,
    icon: 'increment',
  },
  {
    id: 'decrement',
    name: '减量',
    price: 2,
    text: '把一张牌的数字 −1（原数字需 ≥ 1）。',
    needsValue: false,
    icon: 'decrement',
  },
  {
    id: 'duplicate',
    name: '复制',
    price: 3,
    text: '增加一张同数字的新牌，分配新 ID（牌库需少于 60 张）。',
    needsValue: false,
    icon: 'duplicate',
  },
  {
    id: 'eliminate',
    name: '消元',
    price: 3,
    text: '删除一张指定牌（牌库需多于 25 张）。',
    needsValue: false,
    icon: 'eliminate',
  },
  {
    id: 'invert',
    name: '反演',
    price: 2,
    text: '把一张牌的数字变为 9 − 原数字。',
    needsValue: false,
    icon: 'invert',
  },
  {
    id: 'transform',
    name: '转化',
    price: 4,
    text: '把一张牌变为你指定的 0–9（必须与原数字不同）。',
    needsValue: true,
    icon: 'transform',
  },
];

export const OPERATOR_BY_ID: Readonly<Record<OperatorId, OperatorDef>> = Object.fromEntries(
  OPERATORS.map((o) => [o.id, o]),
) as Record<OperatorId, OperatorDef>;
