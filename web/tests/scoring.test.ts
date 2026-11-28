import { describe, expect, it } from 'vitest';
import { evaluate } from '../src/core/scoring';
import { detectPatterns } from '../src/core/patterns';
import { buildRuleset } from '../src/core/rules';
import { commitPlay, commitDiscard, equip as equipThm, resetRoundState } from '../src/core/commit';
import { equip, hand, noTheorems } from './helpers';
import type { PatternId } from '../src/core/types';

const rules = buildRuleset([]);
const idsOf = (...values: number[]): PatternId[] => detectPatterns(values, rules);

describe('§5.3 计分实例（A01）', () => {
  const cases: { cards: number[]; B: number; M: number; score: number; tags: string }[] = [
    { cards: [9], B: 10, M: 1, score: 10, tags: '单数' },
    { cards: [6, 6], B: 14, M: 2, score: 28, tags: '对子' },
    { cards: [2, 4, 8], B: 17, M: 7, score: 119, tags: '等比·积式·奇偶·整除' },
    { cards: [3, 6, 9], B: 21, M: 6, score: 126, tags: '等差·和式·整除' },
    { cards: [1, 2, 3, 5, 8], B: 24, M: 7, score: 168, tags: '递推' },
    { cards: [2, 5, 7], B: 17, M: 5, score: 85, tags: '质数·和式' },
    { cards: [0, 0, 0], B: 3, M: 6, score: 18, tags: '同数·奇偶·和式' },
    { cards: [2, 4], B: 8, M: 0, score: 0, tags: '无' },
    { cards: [2, 8, 4], B: 17, M: 4, score: 68, tags: '奇偶·整除' },
  ];

  for (const c of cases) {
    it(`${c.cards.join(',')} → ${c.score}（${c.tags}）`, () => {
      const r = evaluate(hand(...c.cards), { theorems: noTheorems, playsLeft: 4 });
      expect(r.basePoints).toBe(c.B);
      expect(r.multiplier).toBe(c.M);
      expect(r.score).toBe(c.score);
      expect(r.valid).toBe(c.score > 0);
    });
  }

  it('2,4,8 + 双数效应 + 指数增长 + 多元证明 = 816', () => {
    const r = evaluate(hand(2, 4, 8), {
      theorems: equip('even_double', 'exponential', 'multi_proof'),
      playsLeft: 4,
    });
    expect(r.basePoints).toBe(34);
    expect(r.multiplier).toBe(24);
    expect(r.score).toBe(816);
    expect(r.extraProofs).toBe(3);
  });
});

describe('牌型边界（A02–A09）', () => {
  it('A02：2,8,4 不是等比/积式；8,4,2 是等比', () => {
    expect(idsOf(2, 8, 4)).not.toContain('geometric');
    expect(idsOf(2, 8, 4)).not.toContain('product');
    expect(idsOf(8, 4, 2)).toContain('geometric');
  });

  it('A03：1,2,3 只匹配连续与和式，不匹配等差', () => {
    const ids = idsOf(1, 2, 3);
    expect(ids).toContain('consecutive');
    expect(ids).toContain('sum');
    expect(ids).not.toContain('arithmetic');
    // 并列取优先级：和式在连续之前
    const r = evaluate(hand(1, 2, 3), { theorems: noTheorems, playsLeft: 4 });
    expect(r.primary).toBe('sum');
    expect(r.score).toBe(45);
  });

  it('A04：1,3,5 原本非质数；拥有重新定义后成为质数牌型', () => {
    expect(idsOf(1, 3, 5)).not.toContain('prime');
    const withRedefine = detectPatterns([1, 3, 5], buildRuleset(equip('redefine')));
    expect(withRedefine).toContain('prime');
  });

  it('A04b：质数信仰只认实际数字 2/3/5/7，1 不再加分', () => {
    const r = evaluate(hand(1, 3, 5), {
      theorems: equip('redefine', 'prime_faith'),
      playsLeft: 4,
    });
    // 3、5 各 +15；1 不加
    expect(r.basePoints).toBe(2 + 4 + 6 + 30);
  });

  it('A05：8,9,0,1 原本不连续，循环数轴后连续', () => {
    expect(idsOf(8, 9, 0, 1)).not.toContain('consecutive');
    const cyclic = detectPatterns([8, 9, 0, 1], buildRuleset(equip('cyclic_axis')));
    expect(cyclic).toContain('consecutive');
  });

  it('A06：0,0,0,0 不是递推；4,4,4 不是等比/等差', () => {
    expect(idsOf(0, 0, 0, 0)).not.toContain('recurrence');
    expect(idsOf(4, 4, 4)).not.toContain('geometric');
    expect(idsOf(4, 4, 4)).not.toContain('arithmetic');
    expect(idsOf(4, 4, 4)).toContain('same');
  });

  it('A07：3,6,9,1 不按子集计分，整组无牌型则不得分', () => {
    const r = evaluate(hand(3, 6, 9, 1), { theorems: noTheorems, playsLeft: 4 });
    expect(r.matches.length).toBe(0);
    expect(r.valid).toBe(false);
    expect(r.score).toBe(0);
    expect(r.errors.length).toBeGreaterThan(0);
  });

  it('A08：2,5,7,8 不是质数；3,3,5 可以', () => {
    expect(idsOf(2, 5, 7, 8)).not.toContain('prime');
    expect(idsOf(3, 3, 5)).toContain('prime');
  });

  it('A09：1,2,2,5 需要加法重构才匹配和式', () => {
    expect(idsOf(1, 2, 2, 5)).not.toContain('sum');
    const rebuild = detectPatterns([1, 2, 2, 5], buildRuleset(equip('sum_rebuild')));
    expect(rebuild).toContain('sum');
  });
});

describe('规则改写与上限', () => {
  it('同余牌型只有模数世界解锁后才存在', () => {
    expect(idsOf(2, 5, 8)).not.toContain('congruent');
    const withMod = detectPatterns([2, 5, 8], buildRuleset(equip('modulo_world')));
    expect(withMod).toContain('congruent');
  });

  it('同余允许重复：2,2,5 在解锁后成立', () => {
    const withMod = detectPatterns([2, 2, 5], buildRuleset(equip('modulo_world')));
    expect(withMod).toContain('congruent');
    expect(withMod).not.toContain('divisible');
  });

  it('第六元素把出牌上限提高到 6，但仍不允许 7 张', () => {
    const six = evaluate(hand(1, 2, 3, 4, 5, 6), {
      theorems: equip('sixth_element'),
      playsLeft: 4,
    });
    expect(six.errors.some((e) => e.includes('上限'))).toBe(false);
    const seven = evaluate(hand(1, 2, 3, 4, 5, 6, 7), {
      theorems: equip('sixth_element'),
      playsLeft: 4,
    });
    expect(seven.valid).toBe(false);
  });

  it('加法重构下和式最多 5 张，即使装了第六元素', () => {
    const six = [1, 1, 1, 1, 1, 5];
    const withRebuild = detectPatterns(six, buildRuleset(equip('sum_rebuild', 'sixth_element')));
    expect(withRebuild).not.toContain('sum');
  });

  it('无限集合只加手牌上限，不改变单次出牌上限', () => {
    const ruleset = buildRuleset(equip('infinite_set'));
    expect(ruleset.handLimit).toBe(10);
    expect(ruleset.playLimit).toBe(5);
  });

  it('反向推导给每轮 1 次免费弃牌', () => {
    expect(buildRuleset(equip('reverse')).freeDiscardsPerRound).toBe(1);
  });
});

describe('成长状态（A11–A13）', () => {
  it('A11：大道至简首次和式用旧倍率，下一次生效；出售后清除', () => {
    let thms = equipThm(noTheorems, 'simplicity');
    const first = evaluate(hand(0, 5, 5), { theorems: thms, playsLeft: 4 });
    expect(first.multiplier).toBe(4);
    expect(first.score).toBe(52);

    thms = commitPlay(thms, first);
    const second = evaluate(hand(1, 4, 5), { theorems: thms, playsLeft: 3 });
    expect(second.multiplier).toBe(5);
    expect(second.score).toBe(65);

    // 出售 = 卸下定理，成长一并清空
    const afterSale = thms.filter((t) => t.id !== 'simplicity');
    const again = evaluate(hand(1, 4, 5), { theorems: afterSale, playsLeft: 3 });
    expect(again.multiplier).toBe(4);
  });

  it('A12：延迟满足两次弃牌后 +4，出牌后清零', () => {
    let thms = equipThm(noTheorems, 'delayed');
    thms = commitDiscard(thms);
    thms = commitDiscard(thms);
    const played = evaluate(hand(9), { theorems: thms, playsLeft: 4 });
    expect(played.multiplier).toBe(5);
    expect(played.score).toBe(50);

    thms = commitPlay(thms, played);
    const after = evaluate(hand(9), { theorems: thms, playsLeft: 3 });
    expect(after.multiplier).toBe(1);
  });

  it('延迟满足在轮末清零', () => {
    let thms = equipThm(noTheorems, 'delayed');
    thms = commitDiscard(thms);
    thms = resetRoundState(thms);
    const r = evaluate(hand(9), { theorems: thms, playsLeft: 4 });
    expect(r.multiplier).toBe(1);
  });

  it('A13：唯一解在出牌前仅剩 1 次机会时 ×4', () => {
    const last = evaluate(hand(9), { theorems: equip('unique_solution'), playsLeft: 1 });
    expect(last.multiplier).toBe(4);
    expect(last.score).toBe(40);

    const notLast = evaluate(hand(9), { theorems: equip('unique_solution'), playsLeft: 2 });
    expect(notLast.multiplier).toBe(1);
  });

  it('数学归纳法：同主牌型连击 +2/+4，换牌型重置', () => {
    let thms = equipThm(noTheorems, 'induction');

    const first = evaluate(hand(9), { theorems: thms, playsLeft: 4 });
    expect(first.multiplier).toBe(1);
    thms = commitPlay(thms, first);

    const second = evaluate(hand(9), { theorems: thms, playsLeft: 3 });
    expect(second.multiplier).toBe(3); // 1 + 2
    thms = commitPlay(thms, second);

    const third = evaluate(hand(9), { theorems: thms, playsLeft: 2 });
    expect(third.multiplier).toBe(5); // 1 + 4
    thms = commitPlay(thms, third);

    // 换成对子 → 主牌型变化，连击重置
    const switched = evaluate(hand(6, 6), { theorems: thms, playsLeft: 1 });
    expect(switched.multiplier).toBe(2);
  });

  it('弃牌不打断数学归纳法连击', () => {
    let thms = equipThm(noTheorems, 'induction');
    const first = evaluate(hand(9), { theorems: thms, playsLeft: 4 });
    thms = commitPlay(thms, first);
    thms = commitDiscard(thms);
    const second = evaluate(hand(9), { theorems: thms, playsLeft: 2 });
    expect(second.multiplier).toBe(3);
  });

  it('A10：预览重复 100 次不改变任何状态、不消耗随机数', () => {
    const thms = equip('simplicity', 'delayed', 'induction');
    const snapshot = JSON.stringify(thms);
    const first = evaluate(hand(2, 4, 8), { theorems: thms, playsLeft: 4 });
    for (let i = 0; i < 100; i++) {
      const r = evaluate(hand(2, 4, 8), { theorems: thms, playsLeft: 4 });
      expect(r.score).toBe(first.score);
    }
    expect(JSON.stringify(thms)).toBe(snapshot);
  });
});

describe('计分加成细节', () => {
  it('双数效应只翻倍偶数牌自身点数，不翻倍定理加分', () => {
    const r = evaluate(hand(6, 6), {
      theorems: equip('even_double', 'perfect_six'),
      playsLeft: 4,
    });
    // 6,6 对子：自身 (7+7)=14 → 双数 28；完美数字 +60 → B=88；M=2
    expect(r.basePoints).toBe(88);
    expect(r.score).toBe(176);
  });

  it('微数之美对 0/1/2/3 各 +10', () => {
    const r = evaluate(hand(0, 0, 0), {
      theorems: equip('small_is_beautiful'),
      playsLeft: 4,
    });
    expect(r.basePoints).toBe(3 + 30);
  });

  it('虚无之力按零的个数加算倍率', () => {
    const r = evaluate(hand(0, 0, 0), { theorems: equip('zero_power'), playsLeft: 4 });
    // 主牌型和式 4 + 额外证明 2 + 三张零 18 = 24
    expect(r.multiplier).toBe(24);
  });

  it('长链效应只在恰好 5 张时触发', () => {
    const five = evaluate(hand(1, 2, 3, 4, 5), { theorems: equip('long_chain'), playsLeft: 4 });
    const four = evaluate(hand(1, 2, 3, 4), { theorems: equip('long_chain'), playsLeft: 4 });
    expect(five.multiplier).toBe(8); // 连续 4 × 2
    expect(four.multiplier).toBe(4);
  });

  it('递推之美按张数指数增长', () => {
    const r5 = evaluate(hand(1, 2, 3, 5, 8), {
      theorems: equip('recurrence_beauty'),
      playsLeft: 4,
    });
    expect(r5.multiplier).toBe(7 * 4); // 2^(5-3)
  });

  it('额外证明默认截断到 +2，多元证明解除', () => {
    const capped = evaluate(hand(2, 4, 8), { theorems: noTheorems, playsLeft: 4 });
    expect(capped.extraProofsRaw).toBe(3);
    expect(capped.extraProofs).toBe(2);
    expect(capped.multiplier).toBe(7);

    const uncapped = evaluate(hand(2, 4, 8), {
      theorems: equip('multi_proof'),
      playsLeft: 4,
    });
    expect(uncapped.extraProofs).toBe(3);
    expect(uncapped.multiplier).toBe(8);
  });

  it('空选择不出牌且不计分', () => {
    const r = evaluate([], { theorems: noTheorems, playsLeft: 4 });
    expect(r.valid).toBe(false);
    expect(r.score).toBe(0);
  });

  it('不小于 0 且为整数', () => {
    const r = evaluate(hand(0, 0, 0), { theorems: equip('even_double'), playsLeft: 1 });
    expect(Number.isInteger(r.score)).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(0);
  });
});
