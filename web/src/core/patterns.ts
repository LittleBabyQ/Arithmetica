import type { PatternId, Ruleset } from './types';

/** 各牌型的基础倍率（可由「大道至简」等成长修改，修改在 scoring 层处理） */
export const PATTERN_BASE: Readonly<Record<PatternId, number>> = {
  single: 1,
  pair: 2,
  same: 4,
  parity: 2,
  prime: 3,
  divisible: 3,
  consecutive: 4,
  arithmetic: 4,
  geometric: 5,
  sum: 4,
  product: 5,
  recurrence: 7,
  congruent: 3,
};

/** 主牌型并列时的优先级（越靠前越优先），模数牌型位于质数之后、整除之前 */
export const PRIMARY_PRIORITY: readonly PatternId[] = [
  'recurrence',
  'geometric',
  'product',
  'sum',
  'consecutive',
  'arithmetic',
  'same',
  'prime',
  'congruent',
  'divisible',
  'parity',
  'pair',
  'single',
];

/** 检测与展示顺序＝设计文档 §4 的牌型表顺序 */
export const PATTERN_ORDER: readonly PatternId[] = [
  'single',
  'pair',
  'same',
  'parity',
  'prime',
  'divisible',
  'consecutive',
  'arithmetic',
  'geometric',
  'sum',
  'product',
  'recurrence',
  'congruent',
];

const mod10 = (n: number): number => ((n % 10) + 10) % 10;

function isSingle(v: readonly number[]): boolean {
  return v.length === 1;
}

function isPair(v: readonly number[]): boolean {
  return v.length === 2 && v[0] === v[1];
}

function isSame(v: readonly number[]): boolean {
  return v.length >= 3 && v.every((x) => x === v[0]);
}

/** 奇偶：≥3 张，全部同奇偶；0 属于偶数 */
function isParity(v: readonly number[]): boolean {
  if (v.length < 3) return false;
  const first = v[0]! % 2;
  return v.every((x) => x % 2 === first);
}

/** 质数：≥3 张，每张都落在允许集合内（「重新定义」可含 1） */
function isPrime(v: readonly number[], rules: Ruleset): boolean {
  return v.length >= 3 && v.every((x) => rules.primeAllowed.has(x));
}

/** 整除：≥3 张，全部正整数、互不相同，最小值 m ≥ 2，且每张都被 m 整除 */
function isDivisible(v: readonly number[]): boolean {
  if (v.length < 3) return false;
  if (v.some((x) => x <= 0)) return false;
  if (new Set(v).size !== v.length) return false;
  const m = Math.min(...v);
  if (m < 2) return false;
  return v.every((x) => x % m === 0);
}

/** 连续：≥3 张，相邻差恒为 +1 或恒为 −1；「循环数轴」放宽为 mod 10 恒定 */
function isConsecutive(v: readonly number[], rules: Ruleset): boolean {
  const n = v.length;
  if (n < 3) return false;
  let up = true;
  let down = true;
  for (let i = 1; i < n; i++) {
    const d = v[i]! - v[i - 1]!;
    if (d !== 1) up = false;
    if (d !== -1) down = false;
  }
  if (up || down) return true;
  if (!rules.cyclicConsecutive) return false;
  let cycUp = true;
  let cycDown = true;
  for (let i = 1; i < n; i++) {
    const d = mod10(v[i]! - v[i - 1]!);
    if (d !== 1) cycUp = false;
    if (d !== 9) cycDown = false;
  }
  return cycUp || cycDown;
}

/** 等差：≥3 张，相邻差恒为同一整数且 |差| ≥ 2（与连续互斥） */
function isArithmetic(v: readonly number[]): boolean {
  const n = v.length;
  if (n < 3) return false;
  const d = v[1]! - v[0]!;
  if (Math.abs(d) < 2) return false;
  for (let i = 2; i < n; i++) {
    if (v[i]! - v[i - 1]! !== d) return false;
  }
  return true;
}

/** 等比：≥3 张，全部为正数、公比恒定且不为 1；用整数交叉乘法避免浮点误差 */
function isGeometric(v: readonly number[]): boolean {
  const n = v.length;
  if (n < 3) return false;
  if (v.some((x) => x <= 0)) return false;
  for (let i = 2; i < n; i++) {
    if (v[i]! * v[i - 2]! !== v[i - 1]! * v[i - 1]!) return false;
  }
  // 公比不为 1：要求至少有一个数与首项不同
  return v.some((x) => x !== v[0]);
}

/** 和式：默认 n=3 且 a1+a2=a3；「加法重构」放宽为 3～5 张且前 n−1 张之和等于末张 */
function isSum(v: readonly number[], rules: Ruleset): boolean {
  const n = v.length;
  if (rules.sumRebuild) {
    if (n < 3 || n > 5) return false;
    let head = 0;
    for (let i = 0; i < n - 1; i++) head += v[i]!;
    return head === v[n - 1]!;
  }
  return n === 3 && v[0]! + v[1]! === v[2]!;
}

/** 积式：n=3，a1 ≥ 2、a2 ≥ 2，a1×a2=a3 */
function isProduct(v: readonly number[]): boolean {
  return v.length === 3 && v[0]! >= 2 && v[1]! >= 2 && v[0]! * v[1]! === v[2]!;
}

/** 递推：≥4 张，任意 i≥3 有 aᵢ=aᵢ₋₁+aᵢ₋₂，且至少出现两个不同数字 */
function isRecurrence(v: readonly number[]): boolean {
  const n = v.length;
  if (n < 4) return false;
  for (let i = 2; i < n; i++) {
    if (v[i]! !== v[i - 1]! + v[i - 2]!) return false;
  }
  return new Set(v).size >= 2;
}

/** 同余：≥3 张，除以 3 的余数全部相同，允许重复（需「模数世界」解锁） */
function isCongruent(v: readonly number[]): boolean {
  if (v.length < 3) return false;
  const r = v[0]! % 3;
  return v.every((x) => x % 3 === r);
}

/** 检测所有匹配的牌型，按牌型表顺序返回（顺序无关与顺序相关都在这里处理） */
export function detectPatterns(values: readonly number[], rules: Ruleset): PatternId[] {
  const out: PatternId[] = [];
  if (isSingle(values)) out.push('single');
  if (isPair(values)) out.push('pair');
  if (isSame(values)) out.push('same');
  if (isParity(values)) out.push('parity');
  if (isPrime(values, rules)) out.push('prime');
  if (isDivisible(values)) out.push('divisible');
  if (isConsecutive(values, rules)) out.push('consecutive');
  if (isArithmetic(values)) out.push('arithmetic');
  if (isGeometric(values)) out.push('geometric');
  if (isSum(values, rules)) out.push('sum');
  if (isProduct(values)) out.push('product');
  if (isRecurrence(values)) out.push('recurrence');
  if (rules.congruentEnabled && isCongruent(values)) out.push('congruent');
  return out;
}

/** 某个牌型当前的（成长后）基础倍率 */
export function baseMultiplierOf(id: PatternId, sumBonus = 0): number {
  return id === 'sum' ? PATTERN_BASE.sum + sumBonus : PATTERN_BASE[id];
}

/** 按基础倍率与优先级选出主牌型 */
export function primaryOf(
  matches: readonly { id: PatternId; baseMultiplier: number }[],
): PatternId | null {
  let best: { id: PatternId; baseMultiplier: number } | null = null;
  for (const m of matches) {
    if (!best || m.baseMultiplier > best.baseMultiplier) {
      best = m;
    } else if (m.baseMultiplier === best.baseMultiplier) {
      if (PRIMARY_PRIORITY.indexOf(m.id) < PRIMARY_PRIORITY.indexOf(best.id)) best = m;
    }
  }
  return best?.id ?? null;
}
