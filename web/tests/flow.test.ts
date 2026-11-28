import { describe, expect, it } from 'vitest';
import {
  addPlaytime,
  buyOperator,
  buyTheorem,
  createRun,
  currentTarget,
  discardSelected,
  enterShop,
  nextRound,
  playSelected,
  previewSelection,
  refreshShop,
  sellTheorem,
  toggleSelect,
  type RunState,
} from '../src/core/run';
import { saveRun, loadRun, SAVE_KEY, type StorageLike } from '../src/core/save';
import { buildInitialDeck } from '../src/core/deck';
import { CONFIG, ROUND_COUNT, roundReward, sellPriceOf } from '../src/data/config';
import type { Card, TheoremId } from '../src/core/types';
import { THEOREMS } from '../src/data/theorems';

/** 造一个手牌/抽牌堆可控的状态：手牌取自标准牌库，其余牌放进已用堆，保证 ID 不变量 */
function rig(seed: string, handValues: number[], drawValues: number[] = []): RunState {
  const base = createRun(seed);
  const pool = base.deck.slice();
  const take = (v: number): Card => {
    const i = pool.findIndex((c) => c.value === v);
    if (i < 0) throw new Error(`牌库里没有数字 ${v} 了`);
    return pool.splice(i, 1)[0]!;
  };
  const hand = handValues.map(take);
  const drawPile = drawValues.map(take);
  return { ...base, hand, drawPile, spentPile: pool, selectedIds: [] };
}

function selectAll(state: RunState): RunState {
  let s = state;
  for (const c of state.hand) {
    const r = toggleSelect(s, c.id);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  return s;
}

function play(values: number[], state: RunState): RunState {
  const r = playSelected(selectAll(rig2(state, values)));
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

/** 把当前手牌替换成指定数字（从手牌与抽牌堆里找牌，不够则从已用堆找） */
function rig2(state: RunState, values: number[]): RunState {
  const pools = [state.hand.slice(), state.drawPile.slice(), state.spentPile.slice()];
  const picked: Card[] = [];
  for (const v of values) {
    let found: Card | undefined;
    for (const pool of pools) {
      const i = pool.findIndex((c) => c.value === v);
      if (i >= 0) {
        found = pool.splice(i, 1)[0];
        break;
      }
    }
    if (!found) throw new Error(`没有数字 ${v}`);
    picked.push(found);
  }
  return {
    ...state,
    hand: picked,
    drawPile: pools[1]!,
    spentPile: pools[2]!,
    selectedIds: [],
  };
}

const idSet = (cards: readonly Card[]): string[] => cards.map((c) => c.id).sort();

describe('B 牌库与资源', () => {
  it('B01：开局 40 张、每个数字 4 张，抽 8 张且 ID 不重复', () => {
    const s = createRun('seed-b01');
    expect(s.deck.length).toBe(40);
    const counts = new Map<number, number>();
    for (const c of s.deck) counts.set(c.value, (counts.get(c.value) ?? 0) + 1);
    for (let v = 0; v <= 9; v++) expect(counts.get(v)).toBe(4);

    expect(s.hand.length).toBe(8);
    const all = [...s.hand, ...s.drawPile, ...s.spentPile].map((c) => c.id);
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBe(40);
  });

  it('B02：同值的不同实体能组成对子；同一 ID 不能选两次', () => {
    const s = rig('seed-b02', [6, 6]);
    const picked = selectAll(s);
    expect(picked.selectedIds.length).toBe(2);
    const r = toggleSelect(picked, picked.selectedIds[0]!);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.state.selectedIds.length).toBe(1); // 再点一次是取消选择
    const again = toggleSelect(picked, 'not-exist');
    expect(again.ok).toBe(false);
  });

  it('B03：非法操作不消耗任何资源', () => {
    const s = rig('seed-b03', [2, 4]);
    const picked = selectAll(s);
    const before = { plays: picked.playsLeft, discards: picked.discardsLeft, score: picked.score };
    const r = playSelected(picked);
    expect(r.ok).toBe(false);
    expect(picked.playsLeft).toBe(before.plays);
    expect(picked.discardsLeft).toBe(before.discards);
    expect(picked.score).toBe(before.score);
    expect(picked.hand.length).toBe(2);
  });

  it('B04：抽牌堆不足时只抽剩余量，不重洗已用堆', () => {
    const s = rig('seed-b04', [9], []);
    const picked = selectAll(s);
    const r = playSelected(picked);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.hand.length).toBe(0);
    expect(r.state.drawPile.length).toBe(0);
    expect(r.state.spentPile.length).toBeGreaterThanOrEqual(1);
  });

  it('B05：无限集合让新轮手牌上限为 10；第六元素允许出 6 张但弃牌仍最多 5 张', () => {
    const base = rig('seed-b05', [], []);
    const withInfinite: RunState = {
      ...base,
      round: 1,
      phase: 'SHOP',
      theorems: [{ id: 'infinite_set', state: {} }],
      shopOffers: [],
    };
    const r = nextRound(withInfinite);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.state.hand.length).toBe(10);

    const withSixth: RunState = {
      ...base,
      theorems: [{ id: 'sixth_element', state: {} }],
      hand: rig('seed-b05b', [1, 2, 3, 4, 5, 6]).hand,
      drawPile: rig('seed-b05b', [1, 2, 3, 4, 5, 6]).drawPile,
    };
    const six = selectAll(withSixth);
    expect(six.selectedIds.length).toBe(6);
    // 默认状态下最多只能选 5 张
    const five = rig('seed-b05c', [1, 2, 3, 4, 5, 6, 7]);
    const fiveSelected = selectAll({ ...five, hand: five.hand.slice(0, 5) });
    expect(toggleSelect(fiveSelected, five.hand[5]!.id).ok).toBe(false);

    // 弃牌上限不受第六元素影响：选了 6 张时不能弃
    const discardSix = discardSelected(six);
    expect(discardSix.ok).toBe(false);
    if (!discardSix.ok) expect(discardSix.error).toContain('弃牌最多 5 张');
  });

  it('B06：金币不足、槽位已满、已持有同一定理时拒绝购买', () => {
    const s = rig('seed-b06', [], []);
    const offer = { id: 't:prime_faith', kind: 'theorem' as const, refId: 'prime_faith' as TheoremId, price: 5, sold: false };
    const poor: RunState = { ...s, phase: 'SHOP', gold: 0, shopOffers: [offer] };
    expect(buyTheorem(poor, offer.id).ok).toBe(false);

    const rich: RunState = { ...s, phase: 'SHOP', gold: 99, shopOffers: [offer] };
    const first = buyTheorem(rich, offer.id);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.state.gold).toBe(94);
    expect(first.state.theorems.length).toBe(1);

    const again = buyTheorem({ ...first.state, shopOffers: [offer] }, offer.id);
    expect(again.ok).toBe(false);

    const full: RunState = {
      ...rich,
      theorems: THEOREMS.slice(0, CONFIG.theoremSlots).map((t) => ({ id: t.id, state: {} })),
    };
    expect(buyTheorem(full, offer.id).ok).toBe(false);
  });

  it('B07：算符目标非法不扣钱；合法操作只执行一次', () => {
    const s = rig('seed-b07', [], []);
    const offer = { id: 'o:transform', kind: 'operator' as const, refId: 'transform' as const, price: 4, sold: false };
    const shop: RunState = { ...s, phase: 'SHOP', gold: 10, shopOffers: [offer] };
    const target = shop.deck[0]!;

    const bad = buyOperator(shop, offer.id, target.id, target.value);
    expect(bad.ok).toBe(false);

    const good = buyOperator(shop, offer.id, target.id, (target.value + 1) % 10);
    expect(good.ok).toBe(true);
    if (!good.ok) return;
    expect(good.state.gold).toBe(6);
    expect(good.state.deck.find((c) => c.id === target.id)!.value).toBe((target.value + 1) % 10);
    expect(good.state.operatorPurchases['transform']).toBe(1);

    // 已售出 → 第二次失败
    const second = buyOperator(good.state, offer.id, target.id, (target.value + 2) % 10);
    expect(second.ok).toBe(false);
  });

  it('B08：每次出牌/弃牌后三个区域与牌库模板一一对应且互不相交', () => {
    const s = rig('seed-b08', [1, 2, 3, 5, 8], [4, 6, 7, 9, 0]);
    const played = play([1, 2, 3, 5, 8], s);
    const union = [...played.hand, ...played.drawPile, ...played.spentPile];
    expect(idSet(union)).toEqual(idSet(played.deck));
    expect(new Set(union.map((c) => c.id)).size).toBe(union.length);

    const discarded = discardSelected(selectAll(rig('seed-b08b', [1, 2, 3], [4, 5, 6])));
    expect(discarded.ok).toBe(true);
    if (!discarded.ok) return;
    const union2 = [...discarded.state.hand, ...discarded.state.drawPile, ...discarded.state.spentPile];
    expect(idSet(union2)).toEqual(idSet(discarded.state.deck));
  });
});

describe('C 流程、随机与体验', () => {
  it('C01：达标立即结束本轮，奖励只领一次', () => {
    const s = rig('seed-c01', [3, 6, 9], [3, 6, 9]);
    const first = play([3, 6, 9], s); // 126
    expect(first.phase).toBe('PLAYING');
    // 把分数抬到目标附近，再出一手达标
    const near: RunState = { ...first, score: currentTarget(first) - 126 };
    const cleared = play([3, 6, 9], near);
    expect(cleared.phase).toBe('ROUND_CLEAR');
    // 奖励 = 5 + 剩余出牌次数
    expect(cleared.gold).toBe(s.gold + roundReward(cleared.playsLeft));
    const goldAfter = cleared.gold;
    // 结算阶段继续出牌被拒绝
    const extra = playSelected(cleared);
    expect(extra.ok).toBe(false);
    expect(cleared.gold).toBe(goldAfter);
    // 超额分数不结转
    expect(cleared.score).toBeGreaterThanOrEqual(currentTarget(cleared));
  });

  it('C02：出牌次数耗尽判负；最后一次出牌达标判胜', () => {
    const lose = { ...rig('seed-c02', [9], []), playsLeft: 1 };
    const r = playSelected(selectAll(lose));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.state.phase).toBe('DEFEAT');

    const winBase = { ...rig('seed-c02b', [9], []), playsLeft: 1 };
    const win: RunState = { ...winBase, score: currentTarget(winBase) - 10 };
    const w = playSelected(selectAll(win));
    expect(w.ok).toBe(true);
    if (w.ok) expect(w.state.phase).toBe('ROUND_CLEAR');
  });

  it('C03：前 26 轮有商店，最后一轮（第 27 轮）达标直接胜利且无商店', () => {
    const s = rig('seed-c03', [9], []);
    const lastRound: RunState = {
      ...s,
      round: ROUND_COUNT,
      score: currentTarget({ ...s, round: ROUND_COUNT }) - 10,
      playsLeft: 2,
    };
    const cleared = playSelected(selectAll(lastRound));
    expect(cleared.ok).toBe(true);
    if (!cleared.ok) return;
    expect(cleared.state.phase).toBe('VICTORY');
    expect(enterShop(cleared.state).ok).toBe(false);
    // 最后一轮仍发放胜利奖励
    expect(cleared.state.gold).toBeGreaterThan(s.gold);
  });

  it('C04：相同 seed 与操作序列得到相同抽牌与商店', () => {
    const a = createRun('seed-c04');
    const b = createRun('seed-c04');
    expect(idSet(a.hand)).toEqual(idSet(b.hand));
    expect(idSet(a.drawPile)).toEqual(idSet(b.drawPile));
    expect(a.rngState).toEqual(b.rngState);

    const shopA = enterShop({ ...a, phase: 'ROUND_CLEAR' });
    const shopB = enterShop({ ...b, phase: 'ROUND_CLEAR' });
    expect(shopA.ok && shopB.ok).toBe(true);
    if (shopA.ok && shopB.ok) expect(shopA.state.shopOffers).toEqual(shopB.state.shopOffers);
  });

  it('C05：存档往返恢复准确状态，且不重复领奖', () => {
    const storage = new Map<string, string>();
    const fake: StorageLike = {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => void storage.set(k, v),
      removeItem: (k) => void storage.delete(k),
    };
    const s = rig('seed-c05', [3, 6, 9], [2, 4, 8]);
    const cleared = play([3, 6, 9], s);
    expect(saveRun(cleared, fake)).toBe(true);
    expect(storage.has(SAVE_KEY)).toBe(true);

    const loaded = loadRun(fake);
    expect(loaded.status).toBe('ok');
    if (loaded.status !== 'ok') return;
    expect(loaded.state).toEqual(cleared);
    expect(loaded.state.gold).toBe(cleared.gold);
  });

  it('存档版本不兼容时明确报告', () => {
    const storage = new Map<string, string>();
    const fake: StorageLike = {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => void storage.set(k, v),
      removeItem: (k) => void storage.delete(k),
    };
    storage.set(SAVE_KEY, JSON.stringify({ version: 999, round: 1 }));
    expect(loadRun(fake).status).toBe('incompatible');

    storage.set(SAVE_KEY, 'not json');
    expect(loadRun(fake).status).toBe('corrupt');
  });

  it('C07：快速重复提交不会重复结算', () => {
    const s = rig('seed-c07', [9], []);
    const first = playSelected(selectAll(s));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const again = playSelected(first.state);
    expect(again.ok).toBe(false);
    expect(first.state.score).toBe(10);
  });

  it('previewSelection 与出牌结果一致', () => {
    const s = rig('seed-preview', [2, 4, 8], []);
    const picked = selectAll(s);
    const preview = previewSelection(picked);
    const played = playSelected(picked);
    expect(played.ok).toBe(true);
    if (!played.ok) return;
    expect(played.state.lastHandScore).toBe(preview.score);
  });

  it('预览不消耗随机数', () => {
    const s = rig('seed-purity', [2, 4, 8], []);
    const picked = selectAll(s);
    const before = JSON.stringify(picked.rngState);
    for (let i = 0; i < 50; i++) previewSelection(picked);
    expect(JSON.stringify(picked.rngState)).toBe(before);
  });

  it('商店：刷新扣 2 金币并换掉未购商品，已购商品保留售罄', () => {
    const s = rig('seed-shop', [], []);
    const shop = enterShop({ ...s, phase: 'ROUND_CLEAR' });
    expect(shop.ok).toBe(true);
    if (!shop.ok) return;
    const state = { ...shop.state, gold: 10 };
    const offer = state.shopOffers.find((o) => o.kind === 'theorem')!;
    const bought = buyTheorem(state, offer.id);
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;

    const refreshed = refreshShop(bought.state);
    expect(refreshed.ok).toBe(true);
    if (!refreshed.ok) return;
    expect(refreshed.state.gold).toBe(10 - offer.price - 2);
    expect(refreshed.state.shopOffers.some((o) => o.id === offer.id && o.sold)).toBe(true);
  });

  it('商店：出售定理返还 floor(价格/2)，至少 1', () => {
    const s = rig('seed-sell', [], []);
    const cheap = THEOREMS.find((t) => t.price === 4)!;
    const shop: RunState = {
      ...s,
      phase: 'SHOP',
      gold: 0,
      theorems: [{ id: cheap.id, state: {} }],
      shopOffers: [],
    };
    const r = sellTheorem(shop, cheap.id);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.gold).toBe(sellPriceOf(cheap.price));
    expect(sellPriceOf(4)).toBe(2);
    expect(sellPriceOf(5)).toBe(2);
    expect(r.state.theorems.length).toBe(0);
  });

  it('商店：算符重复购买价格递增', () => {
    const s = rig('seed-repeat', [], []);
    const offer = { id: 'o:increment', kind: 'operator' as const, refId: 'increment' as const, price: 2, sold: false };
    let state: RunState = { ...s, phase: 'SHOP', gold: 20, shopOffers: [offer] };
    const card = state.deck.find((c) => c.value === 0)!;

    const first = buyOperator(state, offer.id, card.id);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    state = { ...first.state, shopOffers: [{ ...offer, price: 3 }] };
    const second = buyOperator(state, offer.id, card.id);
    expect(second.ok).toBe(true);
    if (second.ok) expect(second.state.gold).toBe(20 - 2 - 3);
  });

  it('用时只累计正数毫秒', () => {
    const s = createRun('seed-time');
    expect(addPlaytime(s, 1000).elapsedMs).toBe(1000);
    expect(addPlaytime(s, -5).elapsedMs).toBe(0);
    expect(addPlaytime(s, Number.NaN).elapsedMs).toBe(0);
  });
});
