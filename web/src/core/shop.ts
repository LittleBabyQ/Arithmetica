import { CONFIG } from '../data/config';
import { OPERATORS, OPERATOR_BY_ID } from '../data/operators';
import { THEOREMS } from '../data/theorems';
import type { Rng } from './rng';
import type { OperatorId, ShopOffer, TheoremId } from './types';

/** 算符当前单价：基础价 + 已购买次数（裁决 R6） */
export function operatorPrice(id: OperatorId, purchases: Readonly<Record<string, number>>): number {
  return OPERATOR_BY_ID[id].price + (purchases[id] ?? 0);
}

/** 刷新商店的花费 */
export const REFRESH_COST = CONFIG.shop.refreshCost;

export interface RollShopInput {
  readonly owned: readonly TheoremId[];
  readonly purchases: Readonly<Record<string, number>>;
  /** 上一次展示中的商品；已售出的保留为「售罄」，未售出的重新生成 */
  readonly keep: readonly ShopOffer[];
}

/**
 * 生成/刷新商店商品：3 张定理 + 2 张算符。
 * 同一家商店内不重复同一定理/算符；已购商品保留为「售罄」。
 * 只有这个函数会消耗随机数（生成商品），预览不会。
 */
export function rollShop(rng: Rng, input: RollShopInput): ShopOffer[] {
  const sold = input.keep.filter((o) => o.sold);
  const soldTheoremIds = new Set(
    sold.filter((o) => o.kind === 'theorem').map((o) => o.refId as TheoremId),
  );
  const soldOperatorIds = new Set(
    sold.filter((o) => o.kind === 'operator').map((o) => o.refId as OperatorId),
  );

  const theoremPool = rng
    .shuffle(THEOREMS.filter((t) => !input.owned.includes(t.id) && !soldTheoremIds.has(t.id)))
    .map((t) => t.id);
  const operatorPool = rng
    .shuffle(OPERATORS.filter((o) => !soldOperatorIds.has(o.id as OperatorId)))
    .map((o) => o.id as OperatorId);

  const offers: ShopOffer[] = [];
  for (const o of sold) offers.push(o);

  let theoremCount = offers.filter((o) => o.kind === 'theorem').length;
  for (const id of theoremPool) {
    if (theoremCount >= CONFIG.shop.theoremOffers) break;
    offers.push({
      id: `t:${id}`,
      kind: 'theorem',
      refId: id,
      price: THEOREMS.find((t) => t.id === id)!.price,
      sold: false,
    });
    theoremCount += 1;
  }

  let operatorCount = offers.filter((o) => o.kind === 'operator').length;
  for (const id of operatorPool) {
    if (operatorCount >= CONFIG.shop.operatorOffers) break;
    offers.push({
      id: `o:${id}`,
      kind: 'operator',
      refId: id,
      price: operatorPrice(id, input.purchases),
      sold: false,
    });
    operatorCount += 1;
  }

  return offers;
}
