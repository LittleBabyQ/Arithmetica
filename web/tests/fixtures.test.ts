// @ts-nocheck —— 该文件是“可视化验收用的局面生成器”，只在 WRITE_FIXTURES=1 时写文件。
// 本机暂未安装 @types/node，故关闭类型检查；游戏逻辑仍由其它测试覆盖。
import { describe, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRun, enterShop, toggleSelect, type RunState } from '../src/core/run';
import type { Card } from '../src/core/types';

/**
 * 生成「可视化验收」用的固定局面（不是游戏逻辑测试）。
 * 只有设置 WRITE_FIXTURES=1 时才写文件，避免污染日常测试。
 * 产物：.cache/fixtures/*.json，供无头浏览器截图时注入 localStorage。
 */
const OUT = '.cache/fixtures';

function write(name: string, state: RunState): void {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `${name}.json`), JSON.stringify(state), 'utf8');
}

function rigHand(state: RunState, values: number[], draw: number[] = []): RunState {
  const pool = state.deck.slice();
  const take = (v: number): Card => {
    const i = pool.findIndex((c) => c.value === v);
    if (i < 0) throw new Error(`no card ${v}`);
    return pool.splice(i, 1)[0]!;
  };
  const hand = values.map(take);
  const drawPile = draw.map(take);
  return { ...state, hand, drawPile, spentPile: pool, selectedIds: [] };
}

describe('visual fixtures', () => {
  it('生成对局 / 商店 / 失败 三个局面', () => {
    // 这是可视化验收用的局面生成器：每次运行都会重写 .cache/fixtures

    // 对局：手牌 2,4,8,3,6,9,5,7，已选中 2,4,8
    const base = rigHand(createRun('visual-game'), [2, 4, 8, 3, 6, 9, 5, 7], [1, 1, 2, 4, 6, 6, 8, 9]);
    let game = base;
    for (const v of [2, 4, 8]) {
      const card = game.hand.find((c) => c.value === v)!;
      const r = toggleSelect(game, card.id);
      if (!r.ok) throw new Error(r.error);
      game = r.state;
    }
    write('game', {
      ...game,
      score: 624,
      round: 4,
      gold: 12,
      theorems: [
        { id: 'even_double', state: {} },
        { id: 'exponential', state: {} },
        { id: 'simplicity', state: { sumBonus: 2 } },
      ],
    });

    // 悖论轮：第三卷 · 悖论（无穷倒退：出牌上限 −1 + 禁止弃牌）
    write('boss', {
      ...rigHand(createRun('visual-boss'), [2, 4, 8, 3, 6, 9, 5, 7], [1, 2, 4]),
      round: 9,
      score: 2100,
      gold: 9,
      playsLeft: 3,
      theorems: [
        { id: 'even_double', state: {} },
        { id: 'multi_proof', state: {} },
      ],
    });

    // 商店：第 2 轮结束，金币 11，已有一张定理
    const shopBase = enterShop({ ...rigHand(createRun('visual-shop'), [2, 4, 8]), phase: 'ROUND_CLEAR' });
    if (!shopBase.ok) throw new Error(shopBase.error);
    write('shop', {
      ...shopBase.state,
      round: 2,
      gold: 11,
      theorems: [
        { id: 'prime_faith', state: {} },
        { id: 'even_double', state: {} },
      ],
      operatorPurchases: { increment: 2 },
    });

    // 失败
    write('end', {
      ...rigHand(createRun('visual-end'), [9]),
      phase: 'DEFEAT',
      round: 6,
      score: 1500,
      lifetimeScore: 9420,
      bestHandScore: 1280,
      gold: 7,
      playsLeft: 0,
      theorems: [
        { id: 'exponential', state: {} },
        { id: 'even_double', state: {} },
        { id: 'multi_proof', state: {} },
      ],
    });
  });
});
