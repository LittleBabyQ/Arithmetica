import type { Card, EquippedTheorem, TheoremId } from '../src/core/types';
import { initialStateOf } from '../src/core/rules';

let seq = 0;

/** 造一张牌（ID 唯一，模拟真实牌实体） */
export function card(value: number): Card {
  seq += 1;
  return { id: `t${seq}`, value };
}

export function hand(...values: number[]): Card[] {
  return values.map(card);
}

export function equip(...ids: TheoremId[]): EquippedTheorem[] {
  return ids.map((id) => ({ id, state: initialStateOf(id) }));
}

/** 生成 0..9 各 4 张的标准牌库（40 张） */
export function standardDeck(): Card[] {
  const out: Card[] = [];
  for (let v = 0; v <= 9; v++) {
    for (let i = 0; i < 4; i++) out.push(card(v));
  }
  return out;
}

export const noTheorems: readonly EquippedTheorem[] = [];
