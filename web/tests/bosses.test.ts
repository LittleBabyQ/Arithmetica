import { describe, expect, it } from 'vitest';
import { evaluate } from '../src/core/scoring';
import { buildRuleset } from '../src/core/rules';
import { detectPatterns } from '../src/core/patterns';
import { createRun, discardDisabledReason, playLimitOf, rulesOf } from '../src/core/run';
import { BOSSES, MODIFIER_TEXT, bossForRound, modifiersForRound } from '../src/data/bosses';
import { CHAPTER_COUNT, ROUND_COUNT, chapterOf, isBossRound, roundLabel, roundNameOf, targetOf } from '../src/data/config';
import { equip, hand, noTheorems } from './helpers';
import type { BossModifier } from '../src/core/types';

describe('27 轮 / 9 卷结构', () => {
  it('总轮数 27、卷数 9、每卷第 3 轮是悖论', () => {
    expect(ROUND_COUNT).toBe(27);
    expect(CHAPTER_COUNT).toBe(9);
    for (let r = 1; r <= ROUND_COUNT; r++) {
      expect(isBossRound(r)).toBe(r % 3 === 0);
      expect(chapterOf(r)).toBe(Math.ceil(r / 3));
    }
  });

  it('轮次标签是「第N卷 · 命题一/命题二/悖论」', () => {
    expect(roundNameOf(1)).toBe('命题一');
    expect(roundNameOf(2)).toBe('命题二');
    expect(roundNameOf(3)).toBe('悖论');
    expect(roundLabel(1)).toBe('第一卷 · 命题一');
    expect(roundLabel(15)).toBe('第五卷 · 悖论');
    expect(roundLabel(27)).toBe('第九卷 · 悖论');
  });

  it('目标分数随轮次递增，三段式（命题一 < 命题二 < 悖论）', () => {
    for (let r = 2; r <= ROUND_COUNT; r++) {
      expect(targetOf(r)).toBeGreaterThan(targetOf(r - 1));
    }
    expect(targetOf(1)).toBe(240);
    expect(targetOf(27)).toBe(300000);
  });

  it('九个悖论各有名字与约束，且都有文案', () => {
    expect(BOSSES.length).toBe(9);
    for (let chapter = 1; chapter <= 9; chapter++) {
      const boss = bossForRound(chapter * 3);
      expect(boss).not.toBeNull();
      expect(boss!.modifiers.length).toBeGreaterThan(0);
      for (const m of boss!.modifiers) expect(MODIFIER_TEXT[m].length).toBeGreaterThan(0);
    }
    expect(bossForRound(1)).toBeNull();
    expect(modifiersForRound(3).length).toBeGreaterThan(0);
    expect(modifiersForRound(2)).toEqual([]);
  });
});

describe('悖论约束的实际效果', () => {
  const withMods = (mods: BossModifier[]) => buildRuleset(noTheorems, mods);

  it('无额外证明：匹配再多也只按 0 计', () => {
    const r = evaluate(hand(2, 4, 8), {
      theorems: noTheorems,
      playsLeft: 4,
      modifiers: ['extra_proof_off'],
    });
    expect(r.extraProofs).toBe(0);
    expect(r.multiplier).toBe(5); // 等比 5 + 0
  });

  it('偶数归零：偶数牌自身点数为 0，双数效应也失效', () => {
    const r = evaluate(hand(2, 4, 8), {
      theorems: equip('even_double'),
      playsLeft: 4,
      modifiers: ['even_points_zero'],
    });
    expect(r.basePoints).toBe(0);
    expect(r.score).toBe(0);
  });

  it('倍率封顶：最终倍率不超过 10', () => {
    const r = evaluate(hand(2, 4, 8), {
      theorems: equip('exponential', 'multi_proof'),
      playsLeft: 4,
      modifiers: ['mult_cap_10'],
    });
    expect(r.multiplier).toBe(10);
  });

  it('质数清除：质数牌型不再成立', () => {
    expect(detectPatterns([2, 5, 7], withMods([]))).toContain('prime');
    expect(detectPatterns([2, 5, 7], withMods(['prime_purge']))).not.toContain('prime');
    expect(withMods(['prime_purge']).primeAllowed.size).toBe(0);
  });

  it('局促：出牌上限 −1；删繁就简：手牌上限 −2', () => {
    expect(withMods(['play_limit_minus']).playLimit).toBe(4);
    expect(withMods(['hand_limit_minus']).handLimit).toBe(6);
  });

  it('无可辩驳：禁用弃牌并给出原因', () => {
    const base = createRun('boss-no-discard');
    // 第三卷（round 9）的悖论是「无穷倒退」：出牌上限 −1 + 禁止弃牌
    const bossRound = { ...base, round: 9 };
    expect(rulesOf(bossRound).noDiscard).toBe(true);
    expect(discardDisabledReason(bossRound)).toContain('悖论');
  });

  it('悖论轮的约束会反映在 run 层', () => {
    const base = createRun('boss-limit');
    // 第一卷悖论（反例）：只让偶数点数归零，上限不变
    expect(playLimitOf({ ...base, round: 3 })).toBe(5);
    expect(rulesOf({ ...base, round: 3 }).evenPointsZero).toBe(true);
    // 第三卷悖论（无穷倒退）：出牌上限 −1 且禁止弃牌
    expect(playLimitOf({ ...base, round: 9 })).toBe(4);
    expect(rulesOf({ ...base, round: 9 }).noDiscard).toBe(true);
    // 第五卷悖论（零除）：偶数归零 + 质数清除
    expect(rulesOf({ ...base, round: 15 }).evenPointsZero).toBe(true);
    expect(rulesOf({ ...base, round: 15 }).primeAllowed.size).toBe(0);
  });
});
