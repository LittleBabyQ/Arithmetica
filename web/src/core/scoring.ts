import type {
  BossModifier,
  BreakdownEntry,
  Card,
  EquippedTheorem,
  PatternId,
  PatternMatch,
  ScoreResult,
  TheoremId,
} from './types';
import { baseMultiplierOf, detectPatterns, primaryOf } from './patterns';
import { buildRuleset, PRIME_BASE, stateOf } from './rules';
import { patternName } from '../data/patterns';
import { THEOREM_BY_ID } from '../data/theorems';

export interface ScoringContext {
  /** 已装备定理（读取成长状态） */
  readonly theorems: readonly EquippedTheorem[];
  /** 本次出牌前的剩余出牌次数（用于「唯一解」） */
  readonly playsLeft: number;
  /** 本轮悖论约束（Boss 轮） */
  readonly modifiers?: readonly BossModifier[];
}

interface MultiplierEntry {
  readonly label: string;
  readonly factor: number;
  readonly theorem?: TheoremId;
}

/** 纯函数：计算一次出牌的得分与明细。绝不修改任何状态、绝不消耗随机数。 */
export function evaluate(cards: readonly Card[], ctx: ScoringContext): ScoreResult {
  const values = cards.map((c) => c.value);
  const n = values.length;
  const rules = buildRuleset(ctx.theorems, ctx.modifiers ?? []);
  const has = (id: TheoremId): boolean => ctx.theorems.some((t) => t.id === id);
  const sumBonus = Number(stateOf(ctx.theorems, 'simplicity').sumBonus ?? 0);

  const ids = detectPatterns(values, rules);
  const uncapped = rules.extraProofUncapped;
  const extraProofsRaw = Math.max(0, ids.length - 1);
  const extraProofs = rules.extraProofDisabled
    ? 0
    : uncapped
      ? extraProofsRaw
      : Math.min(2, extraProofsRaw);
  const activeExtra = 1 + extraProofs;

  const matches: PatternMatch[] = ids.map((id, index) => ({
    id,
    baseMultiplier: baseMultiplierOf(id, sumBonus),
    extraProofActive: index < activeExtra,
  }));

  const primary: PatternId | null = primaryOf(matches);

  const errors: string[] = [];
  if (n === 0) errors.push('未选择任何牌');
  else if (n > rules.playLimit) errors.push(`单次出牌上限为 ${rules.playLimit} 张`);
  if (n > 0 && matches.length === 0) errors.push('未形成有效牌型');

  const valid = errors.length === 0;

  // —— 基础点数 B ——
  let ownPoints = 0;
  let evenBonus = 0;
  let zeroedPoints = 0;
  for (const v of values) {
    const base = v + 1;
    const zeroed = rules.evenPointsZero && v % 2 === 0;
    if (zeroed) {
      zeroedPoints += base;
      continue;
    }
    ownPoints += base;
    if (has('even_double') && v % 2 === 0) evenBonus += base;
  }
  const pointAdds: { label: string; value: number }[] = [];
  let pointBonus = 0;
  if (has('prime_faith')) {
    const hit = values.filter((v) => PRIME_BASE.has(v)).length;
    if (hit > 0) {
      pointBonus += hit * 15;
      pointAdds.push({ label: `质数信仰 +${hit * 15}`, value: hit * 15 });
    }
  }
  if (has('perfect_six')) {
    const hit = values.filter((v) => v === 6).length;
    if (hit > 0) {
      pointBonus += hit * 30;
      pointAdds.push({ label: `完美数字 +${hit * 30}`, value: hit * 30 });
    }
  }
  if (has('small_is_beautiful')) {
    const hit = values.filter((v) => v <= 3).length;
    if (hit > 0) {
      pointBonus += hit * 10;
      pointAdds.push({ label: `微数之美 +${hit * 10}`, value: hit * 10 });
    }
  }
  const basePoints = ownPoints + evenBonus + pointBonus;

  // —— 加算倍率 ——
  const addEntries: { label: string; value: number }[] = [];
  if (extraProofs > 0) addEntries.push({ label: `额外证明 +${extraProofs}`, value: extraProofs });
  if (has('zero_power')) {
    const zeros = values.filter((v) => v === 0).length;
    if (zeros > 0) addEntries.push({ label: `虚无之力 +${zeros * 6}`, value: zeros * 6 });
  }
  if (has('delayed')) {
    const accum = Number(stateOf(ctx.theorems, 'delayed').accum ?? 0);
    if (accum > 0) addEntries.push({ label: `延迟满足 +${accum}`, value: accum });
  }
  if (has('induction') && primary) {
    const st = stateOf(ctx.theorems, 'induction');
    const streak = Number(st.streak ?? 0);
    if (String(st.lastPrimary ?? '') === primary && streak > 0) {
      addEntries.push({ label: `数学归纳法 +${2 * streak}`, value: 2 * streak });
    }
  }
  const addTotal = addEntries.reduce((acc, e) => acc + e.value, 0);

  const primaryBase = primary ? (matches.find((m) => m.id === primary)?.baseMultiplier ?? 0) : 0;
  let multiplier = valid ? primaryBase + addTotal : 0;

  // —— 乘算倍率 ——
  const multipliers: MultiplierEntry[] = [];
  if (has('exponential') && ids.includes('geometric')) {
    multipliers.push({ label: '指数增长 ×3', factor: 3, theorem: 'exponential' });
  }
  if (has('recurrence_beauty') && ids.includes('recurrence') && n >= 4) {
    const factor = 2 ** (n - 3);
    multipliers.push({ label: `递推之美 ×${factor}`, factor, theorem: 'recurrence_beauty' });
  }
  if (has('long_chain') && n === 5) {
    multipliers.push({ label: '长链效应 ×2', factor: 2, theorem: 'long_chain' });
  }
  if (has('unique_solution') && ctx.playsLeft === 1) {
    multipliers.push({ label: '唯一解 ×4', factor: 4, theorem: 'unique_solution' });
  }
  let capped = false;
  if (valid) {
    for (const m of multipliers) multiplier *= m.factor;
    if (Number.isFinite(rules.multiplierCap) && multiplier > rules.multiplierCap) {
      multiplier = rules.multiplierCap;
      capped = true;
    }
  }

  const score = valid ? Math.floor(basePoints * multiplier) : 0;

  // —— 明细 ——
  const breakdown: BreakdownEntry[] = [];
  breakdown.push({
    kind: 'info',
    label: '牌面',
    value: 0,
    note: values.length > 0 ? values.join(' · ') : '（空）',
  });
  if (ids.length > 0) {
    breakdown.push({
      kind: 'info',
      label: '匹配牌型',
      value: 0,
      note: ids.map((id) => patternName(id)).join(' · '),
    });
  }
  breakdown.push({
    kind: 'points',
    label: '基础点数',
    value: basePoints,
    note:
      evenBonus > 0
        ? `含双数效应 +${evenBonus}`
        : zeroedPoints > 0
          ? `偶数归零 −${zeroedPoints}`
          : undefined,
  });
  for (const p of pointAdds) breakdown.push({ kind: 'points', label: p.label, value: p.value });
  for (const a of addEntries) breakdown.push({ kind: 'add', label: a.label, value: a.value });
  for (const m of multipliers) breakdown.push({ kind: 'mult', label: m.label, value: m.factor });
  if (capped) {
    breakdown.push({ kind: 'info', label: '倍率封顶', value: 0, note: `最终倍率限制为 ${rules.multiplierCap}` });
  }
  if (rules.extraProofDisabled) {
    breakdown.push({ kind: 'info', label: '无额外证明', value: 0, note: '本轮的悖论取消了多重证明奖励' });
  }
  breakdown.push({
    kind: 'total',
    label: valid ? '本次得分' : '不计分',
    value: score,
    note: valid ? `${basePoints} × ${multiplier} = ${score}` : undefined,
  });
  if (!valid && errors.length > 0) {
    breakdown.push({ kind: 'info', label: '原因', value: 0, note: errors.join('；') });
  }

  return {
    valid,
    cardCount: n,
    matches,
    primary,
    basePoints,
    multiplier,
    score,
    extraProofs,
    extraProofsRaw,
    breakdown,
    errors,
  };
}

/** 供 UI 使用：主牌型与所有匹配标签 */
export function describeMatches(result: ScoreResult): string {
  if (result.matches.length === 0) return '未形成有效牌型';
  return result.matches.map((m) => patternName(m.id)).join(' · ');
}

/** 定理名（商店/图鉴/明细通用） */
export function theoremLabel(id: TheoremId): string {
  return THEOREM_BY_ID[id].name;
}
