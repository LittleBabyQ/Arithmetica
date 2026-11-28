import { CONFIG } from '../data/config';
import type { BossModifier, Ruleset, TheoremId, TheoremState } from '../core/types';

/** 质数的基准集合（不含 1）；「重新定义」只影响牌型判定，不影响「质数信仰」的加分 */
export const PRIME_BASE: ReadonlySet<number> = new Set([2, 3, 5, 7]);
const EMPTY_SET: ReadonlySet<number> = new Set();

/** 定理的初始成长状态 */
export function initialStateOf(id: TheoremId): TheoremState {
  switch (id) {
    case 'simplicity':
      return { sumBonus: 0 };
    case 'delayed':
      return { accum: 0 };
    case 'induction':
      return { lastPrimary: '', streak: 0 };
    default:
      return {};
  }
}

export interface RuleInput {
  readonly id: TheoremId;
  readonly state: TheoremState;
}

/**
 * 由已装备定理 + 本轮悖论约束推导规则集（纯函数）。
 * 悖论约束写在 modifiers 里，界面会提前公布。
 */
export function buildRuleset(
  theorems: readonly RuleInput[],
  modifiers: readonly BossModifier[] = [],
): Ruleset {
  const has = (id: TheoremId): boolean => theorems.some((t) => t.id === id);
  const mod = (m: BossModifier): boolean => modifiers.includes(m);

  const primePurged = mod('prime_purge');
  const primeAllowed = primePurged
    ? EMPTY_SET
    : has('redefine')
      ? new Set([1, 2, 3, 5, 7])
      : PRIME_BASE;

  return {
    handLimit: Math.max(1, CONFIG.handLimit + (has('infinite_set') ? 2 : 0) + (mod('hand_limit_minus') ? -2 : 0)),
    playLimit: Math.max(1, CONFIG.playLimit + (has('sixth_element') ? 1 : 0) + (mod('play_limit_minus') ? -1 : 0)),
    maxDiscardPerAction: CONFIG.maxDiscardPerAction,
    freeDiscardsPerRound: has('reverse') ? 1 : 0,
    primeAllowed,
    cyclicConsecutive: has('cyclic_axis'),
    sumRebuild: has('sum_rebuild'),
    congruentEnabled: has('modulo_world'),
    extraProofUncapped: has('multi_proof'),
    extraProofDisabled: mod('extra_proof_off'),
    evenPointsZero: mod('even_points_zero'),
    noDiscard: mod('no_discard'),
    multiplierCap: mod('mult_cap_10') ? 10 : Number.POSITIVE_INFINITY,
    resetCombo: mod('reset_combo'),
  };
}

/** 读取某个定理的成长状态（不存在则用初始状态） */
export function stateOf(theorems: readonly RuleInput[], id: TheoremId): TheoremState {
  return theorems.find((t) => t.id === id)?.state ?? initialStateOf(id);
}
