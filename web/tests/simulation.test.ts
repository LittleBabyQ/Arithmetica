import { describe, expect, it } from 'vitest';
import {
  buyTheorem,
  clearSelection,
  createRun,
  currentTarget,
  discardSelected,
  enterShop,
  nextRound,
  playLimitOf,
  playSelected,
  previewSelection,
  refreshShop,
  type RunState,
} from '../src/core/run';
import { CONFIG, ROUND_COUNT } from '../src/data/config';
import { THEOREMS } from '../src/data/theorems';
import type { Card } from '../src/core/types';
import { toggleSelect } from '../src/core/run';

/**
 * 自动策略模拟（不是玩家体验的替代品）：
 * 用一个贪心 bot 跑若干固定种子，用来验证
 *   1) 引擎在长时间、多轮、商店交易下不会崩、不变量不破；
 *   2) 给出每轮通关率的粗数据，供后续数值调整参考（裁决 R5）。
 */

interface Order {
  cards: Card[];
  score: number;
}

function bestPlay(state: RunState): Order | null {
  const hand = state.hand;
  const limit = playLimitOf(state);
  const n = hand.length;
  let best: Order | null = null;

  const consider = (cards: Card[]): void => {
    const r = previewSelectionQuiet(state, cards);
    if (!r) return;
    if (!best || r.score > best.score) best = { cards, score: r.score };
  };

  const combos: Card[][] = [];
  const pick = (start: number, acc: Card[]): void => {
    if (acc.length > 0) combos.push(acc.slice());
    if (acc.length >= limit) return;
    for (let i = start; i < n; i++) {
      acc.push(hand[i]!);
      pick(i + 1, acc);
      acc.pop();
    }
  };
  pick(0, []);

  for (const combo of combos) {
    const asc = [...combo].sort((a, b) => a.value - b.value);
    consider(asc);
    consider([...asc].reverse());
    consider(combo);
  }
  return best;
}

/** 用引擎算分，但不经过选牌状态：临时构造选中态 */
function previewSelectionQuiet(state: RunState, cards: Card[]): { score: number } | null {
  const ids = cards.map((c) => c.id);
  const probe: RunState = { ...state, selectedIds: ids };
  const r = previewSelection(probe);
  return r.valid ? { score: r.score } : null;
}

function invariantOk(state: RunState): boolean {
  const ids = [...state.hand, ...state.drawPile, ...state.spentPile].map((c) => c.id);
  if (new Set(ids).size !== ids.length) return false;
  const deckIds = new Set(state.deck.map((c) => c.id));
  if (ids.length !== state.deck.length) return false;
  if (!ids.every((id) => deckIds.has(id))) return false;
  if (state.deck.length < CONFIG.deckMin || state.deck.length > CONFIG.deckMax + 40) return false;
  if (!Number.isFinite(state.score) || state.score < 0) return false;
  if (state.gold < 0) return false;
  return true;
}

function buySomething(state: RunState): RunState {
  let s = state;
  const slotFree = s.theorems.length < CONFIG.theoremSlots;
  if (slotFree) {
    const offers = s.shopOffers
      .filter((o) => o.kind === 'theorem' && !o.sold && o.price <= s.gold)
      .sort((a, b) => a.price - b.price);
    for (const offer of offers) {
      const r = buyTheorem(s, offer.id);
      if (r.ok) {
        s = r.state;
        break;
      }
    }
  }
  const refreshed = refreshShop(s);
  if (refreshed.ok) s = refreshed.state;
  return s;
}

interface Outcome {
  seed: string;
  round: number;
  victory: boolean;
  lifetimeScore: number;
  steps: number;
}

function simulate(seed: string, maxSteps = 400): Outcome {
  let state = createRun(seed);
  let steps = 0;
  while (state.phase !== 'VICTORY' && state.phase !== 'DEFEAT' && steps < maxSteps) {
    steps += 1;
    if (!invariantOk(state)) throw new Error(`不变量被破坏（seed=${seed}, phase=${state.phase}）`);

    if (state.phase === 'PLAYING') {
      state = clearSelection(state);
      const best = bestPlay(state);
      if (best) {
        let s = state;
        for (const c of best.cards) {
          const r = toggleSelect(s, c.id);
          if (!r.ok) throw new Error(r.error);
          s = r.state;
        }
        const played = playSelected(s);
        if (played.ok) {
          state = played.state;
          continue;
        }
      }
      // 出不了好牌 → 弃掉最小的两张
      let s = state;
      const worst = [...s.hand].sort((a, b) => a.value - b.value).slice(0, 2);
      for (const c of worst) {
        const r = toggleSelect(s, c.id);
        if (r.ok) s = r.state;
      }
      const discarded = discardSelected(s);
      if (discarded.ok) {
        state = discarded.state;
        continue;
      }
      // 弃牌也不行：直接出最小的一张（单数一定合法）
      const single = [...s.hand].sort((a, b) => a.value - b.value)[0];
      if (!single) break;
      const r = toggleSelect(s, single.id);
      if (!r.ok) break;
      const played = playSelected(r.state);
      if (!played.ok) break;
      state = played.state;
      continue;
    }

    if (state.phase === 'ROUND_CLEAR') {
      const shop = enterShop(state);
      if (!shop.ok) throw new Error(shop.error);
      state = shop.state;
      continue;
    }

    if (state.phase === 'SHOP') {
      state = buySomething(state);
      const next = nextRound(state);
      state = next.ok ? next.state : { ...state, phase: 'DEFEAT' };
      continue;
    }

    break;
  }
  return {
    seed,
    round: state.round,
    victory: state.phase === 'VICTORY',
    lifetimeScore: state.lifetimeScore,
    steps,
  };
}

describe('自动策略模拟（引擎健壮性 + 粗平衡数据）', () => {
  it('30 个固定种子能完整跑完且不变量成立', () => {
    const outcomes: Outcome[] = [];
    for (let i = 0; i < 30; i++) outcomes.push(simulate(`sim-${i}`));

    expect(outcomes.length).toBe(30);
    for (const o of outcomes) {
      expect(o.steps).toBeLessThan(400);
      expect(o.round).toBeGreaterThanOrEqual(1);
      expect(o.round).toBeLessThanOrEqual(ROUND_COUNT);
      expect(o.lifetimeScore).toBeGreaterThanOrEqual(0);
    }

    const victories = outcomes.filter((o) => o.victory).length;
    const avgRound = outcomes.reduce((a, o) => a + o.round, 0) / outcomes.length;
    // 打印出来给人看（不是断言）：当前数值下的粗略通关情况
    console.log(
      `[sim] 通关 ${victories}/30，平均到达第 ${avgRound.toFixed(2)} 轮，` +
        `目标曲线 ${CONFIG.targets.join(' / ')}`,
    );
    expect(Number.isFinite(avgRound)).toBe(true);
    expect(currentTarget(createRun('sim-check'))).toBeGreaterThan(0);
    expect(THEOREMS.length).toBe(20);
  }, 60000);
});
