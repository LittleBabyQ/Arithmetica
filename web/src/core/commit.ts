import type { EquippedTheorem, ScoreResult, TheoremId, TheoremState } from './types';
import { initialStateOf } from './rules';

/** 装备一个新定理（状态为初始值） */
export function equip(theorems: readonly EquippedTheorem[], id: TheoremId): EquippedTheorem[] {
  if (theorems.some((t) => t.id === id)) return theorems.slice();
  return [...theorems, { id, state: initialStateOf(id) }];
}

/** 卸下定理（出售），其状态一并丢弃 */
export function unequip(theorems: readonly EquippedTheorem[], id: TheoremId): EquippedTheorem[] {
  return theorems.filter((t) => t.id !== id);
}

function patch(
  theorems: readonly EquippedTheorem[],
  id: TheoremId,
  fn: (state: TheoremState) => TheoremState,
): EquippedTheorem[] {
  return theorems.map((t) => (t.id === id ? { id: t.id, state: fn(t.state) } : t));
}

/**
 * 出牌成功后提交状态（只有真正出牌成功才调用；预览绝不调用）。
 * - 大道至简：本次匹配和式后，下一手的和式基础倍率 +1（本次已用旧倍率）
 * - 延迟满足：累积值被本次出牌消耗清零
 * - 数学归纳法：主牌型与上次相同则连击 +1，否则重置为 1
 */
export function commitPlay(
  theorems: readonly EquippedTheorem[],
  result: ScoreResult,
  opts: { resetCombo?: boolean } = {},
): EquippedTheorem[] {
  let next = theorems.slice();

  if (result.matches.some((m) => m.id === 'sum')) {
    next = patch(next, 'simplicity', (s) => ({ ...s, sumBonus: Number(s.sumBonus ?? 0) + 1 }));
  }

  if (next.some((t) => t.id === 'delayed')) {
    next = patch(next, 'delayed', (s) => ({ ...s, accum: 0 }));
  }

  if (result.primary) {
    const primary = result.primary;
    if (opts.resetCombo) {
      // 悖论「连击断裂」：每次出牌后连击清零
      next = patch(next, 'induction', (s) => ({ ...s, lastPrimary: '', streak: 0 }));
    } else {
      next = patch(next, 'induction', (s) => {
        const same = String(s.lastPrimary ?? '') === primary;
        const streak = same ? Number(s.streak ?? 0) + 1 : 1;
        return { ...s, lastPrimary: primary, streak };
      });
    }
  }

  return next;
}

/**
 * 失败/成功弃牌后提交状态。
 * - 延迟满足：每次成功弃牌累积 +2 加算倍率
 * - 数学归纳法：弃牌不打断连击（不改动）
 */
export function commitDiscard(theorems: readonly EquippedTheorem[]): EquippedTheorem[] {
  if (!theorems.some((t) => t.id === 'delayed')) return theorems.slice();
  return patch(theorems, 'delayed', (s) => ({ ...s, accum: Number(s.accum ?? 0) + 2 }));
}

/**
 * 轮末重置：延迟满足清零、数学归纳法连击清零；大道至简的成长整局保留。
 */
export function resetRoundState(theorems: readonly EquippedTheorem[]): EquippedTheorem[] {
  let next = theorems.slice();
  if (next.some((t) => t.id === 'delayed')) {
    next = patch(next, 'delayed', (s) => ({ ...s, accum: 0 }));
  }
  if (next.some((t) => t.id === 'induction')) {
    next = patch(next, 'induction', (s) => ({ ...s, lastPrimary: '', streak: 0 }));
  }
  return next;
}
