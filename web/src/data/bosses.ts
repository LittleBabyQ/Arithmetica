import type { BossModifier } from '../core/types';
import { chapterOf, isBossRound } from './config';

export interface BossDef {
  readonly id: string;
  /** 悖论的名字 */
  readonly name: string;
  /** 一句话概念（图鉴/预告用） */
  readonly concept: string;
  readonly modifiers: readonly BossModifier[];
}

/** 每条约束的展示文案与说明（提前公布，玩家能针对性构筑） */
export const MODIFIER_TEXT: Readonly<Record<BossModifier, string>> = {
  extra_proof_off: '无额外证明：多重证明不再加成（额外证明恒为 0）',
  play_limit_minus: '局促：单次出牌上限 −1（最多 4 张）',
  even_points_zero: '偶数归零：偶数牌自身基础点数视为 0',
  no_discard: '无可辩驳：本轮无法弃牌',
  prime_purge: '质数清除：质数牌型不再成立',
  mult_cap_10: '倍率封顶：最终倍率最高 10',
  hand_limit_minus: '删繁就简：本轮手牌上限 −2',
  reset_combo: '连击断裂：每次出牌后连击清零',
};

/** 9 个悖论，分别对应第 9 卷的每一卷 */
export const BOSSES: readonly BossDef[] = [
  {
    id: 'counterexample',
    name: '反例',
    concept: '只要一个反例，整个命题就不再成立。',
    modifiers: ['even_points_zero'],
  },
  {
    id: 'undecidable',
    name: '不可判定',
    concept: '证明与否定都无法完成——多余的关系不再计分。',
    modifiers: ['extra_proof_off'],
  },
  {
    id: 'infinite_regress',
    name: '无穷倒退',
    concept: '每一步都需要前一步，于是永远没有尽头。',
    modifiers: ['play_limit_minus', 'no_discard'],
  },
  {
    id: 'self_ref',
    name: '自指',
    concept: '这句话是假的——倍率被自己的上限困住。',
    modifiers: ['mult_cap_10'],
  },
  {
    id: 'zero_div',
    name: '零除',
    concept: '除以零没有答案，偶数与质数同时失效。',
    modifiers: ['even_points_zero', 'prime_purge'],
  },
  {
    id: 'axiom_break',
    name: '公理断裂',
    concept: '质数的定义被抽走，最稳的牌型不再可靠。',
    modifiers: ['prime_purge'],
  },
  {
    id: 'blind_proof',
    name: '盲目证明',
    concept: '看不全手上的牌，也要给出证明。',
    modifiers: ['hand_limit_minus'],
  },
  {
    id: 'contradiction',
    name: '矛盾',
    concept: '同一条路不能走两次，连击被迫归零。',
    modifiers: ['reset_combo'],
  },
  {
    id: 'last_theorem',
    name: '最终定理',
    concept: '最后一题：既没有额外证明，也没有多余的牌。',
    modifiers: ['extra_proof_off', 'play_limit_minus'],
  },
];

export const BOSS_BY_ID: Readonly<Record<string, BossDef>> = Object.fromEntries(
  BOSSES.map((b) => [b.id, b]),
);

/** 第 round 轮的悖论（不是悖论轮则返回 null） */
export function bossForRound(round: number): BossDef | null {
  if (!isBossRound(round)) return null;
  const index = (chapterOf(round) - 1) % BOSSES.length;
  return BOSSES[index] ?? null;
}

/** 第 round 轮的悖论约束（普通轮为空数组） */
export function modifiersForRound(round: number): readonly BossModifier[] {
  return bossForRound(round)?.modifiers ?? [];
}
