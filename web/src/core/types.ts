/** 数术 ARITHMETICA — 核心数据类型 */

export type CardId = string;

/** 一张数字牌。相同数字是不同实体，ID 唯一。 */
export interface Card {
  readonly id: CardId;
  readonly value: number;
}

/** 13 种牌型（含「模数世界」解锁的同余）。 */
export type PatternId =
  | 'single'
  | 'pair'
  | 'same'
  | 'parity'
  | 'prime'
  | 'divisible'
  | 'consecutive'
  | 'arithmetic'
  | 'geometric'
  | 'sum'
  | 'product'
  | 'recurrence'
  | 'congruent';

export type TheoremId =
  | 'prime_faith'
  | 'zero_power'
  | 'perfect_six'
  | 'even_double'
  | 'exponential'
  | 'recurrence_beauty'
  | 'long_chain'
  | 'simplicity'
  | 'cyclic_axis'
  | 'redefine'
  | 'multi_proof'
  | 'modulo_world'
  | 'sum_rebuild'
  | 'infinite_set'
  | 'sixth_element'
  | 'reverse'
  | 'delayed'
  | 'unique_solution'
  | 'induction'
  | 'small_is_beautiful';

export type OperatorId = 'increment' | 'decrement' | 'duplicate' | 'eliminate' | 'invert' | 'transform';

/** 状态机阶段（暂停只是 UI 覆盖层，不进入状态机） */
export type Phase = 'TITLE' | 'PLAYING' | 'ROUND_CLEAR' | 'SHOP' | 'VICTORY' | 'DEFEAT';

/** 商店商品 */
export interface ShopOffer {
  readonly id: string;
  readonly kind: 'theorem' | 'operator';
  readonly refId: TheoremId | OperatorId;
  readonly price: number;
  readonly sold: boolean;
}

/** 定理的专属成长状态；不同定理用不同字段。 */
export interface TheoremState {
  /** 大道至简：和式基础倍率累计加成 */
  sumBonus?: number;
  /** 延迟满足：累积的加算倍率 */
  accum?: number;
  /** 数学归纳法：上一次成功出牌的主牌型 */
  lastPrimary?: string;
  /** 数学归纳法：当前连续次数 */
  streak?: number;
}

export interface EquippedTheorem {
  readonly id: TheoremId;
  readonly state: TheoremState;
}

/** 悖论（Boss）轮施加的规则约束 */
export type BossModifier =
  | 'extra_proof_off'
  | 'play_limit_minus'
  | 'even_points_zero'
  | 'no_discard'
  | 'prime_purge'
  | 'mult_cap_10'
  | 'hand_limit_minus'
  | 'reset_combo';

/** 规则集：由已装备定理 + 悖论约束推导得到，牌型判定与上限都读这个对象。 */
export interface Ruleset {
  readonly handLimit: number;
  readonly playLimit: number;
  readonly maxDiscardPerAction: number;
  readonly freeDiscardsPerRound: number;
  readonly primeAllowed: ReadonlySet<number>;
  readonly cyclicConsecutive: boolean;
  readonly sumRebuild: boolean;
  readonly congruentEnabled: boolean;
  readonly extraProofUncapped: boolean;
  /** 悖论：额外证明恒为 0 */
  readonly extraProofDisabled: boolean;
  /** 悖论：偶数牌自身基础点数视为 0 */
  readonly evenPointsZero: boolean;
  /** 悖论：本轮不能弃牌 */
  readonly noDiscard: boolean;
  /** 悖论：最终倍率上限（默认 Infinity） */
  readonly multiplierCap: number;
  /** 悖论：每次出牌后连击清零 */
  readonly resetCombo: boolean;
}

export interface PatternMatch {
  readonly id: PatternId;
  /** 结算前的当前基础倍率（含大道至简成长） */
  readonly baseMultiplier: number;
  /** 是否计入额外证明奖励（超出上限时为 false） */
  readonly extraProofActive: boolean;
}

export type BreakdownKind = 'info' | 'points' | 'add' | 'mult' | 'total';

export interface BreakdownEntry {
  readonly kind: BreakdownKind;
  readonly label: string;
  readonly value: number;
  readonly note?: string;
}

export interface ScoreResult {
  readonly valid: boolean;
  readonly cardCount: number;
  readonly matches: readonly PatternMatch[];
  readonly primary: PatternId | null;
  /** 基础点数 B */
  readonly basePoints: number;
  /** 最终倍率 M */
  readonly multiplier: number;
  readonly score: number;
  /** 实际计入的额外证明数 */
  readonly extraProofs: number;
  /** 本可获得的额外证明数（未截断） */
  readonly extraProofsRaw: number;
  readonly breakdown: readonly BreakdownEntry[];
  /** 不能出牌的原因（valid 为 false 时非空） */
  readonly errors: readonly string[];
}
