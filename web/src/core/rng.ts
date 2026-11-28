/**
 * 可复现随机源（mulberry32）。
 * 只保存 32 位状态，可序列化进存档，保证「相同 seed + 相同行动序列 → 相同结果」。
 */

export interface RngState {
  readonly a: number;
}

export interface Rng {
  /** [0,1) 浮点 */
  next(): number;
  /** [0, maxExclusive) 整数 */
  int(maxExclusive: number): number;
  /** 原地不改动地洗牌，返回新数组（Fisher–Yates） */
  shuffle<T>(items: readonly T[]): T[];
  /** 取一个随机元素 */
  pick<T>(items: readonly T[]): T;
  snapshot(): RngState;
}

/** 字符串种子 → 32 位整数（FNV-1a） */
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function createRng(seed: string | RngState): Rng {
  let a = typeof seed === 'string' ? hashSeed(seed) : seed.a >>> 0;

  const next = (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (maxExclusive: number): number => {
    if (maxExclusive <= 0) return 0;
    return Math.floor(next() * maxExclusive);
  };

  const shuffle = <T,>(items: readonly T[]): T[] => {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(i + 1);
      const tmp = out[i]!;
      out[i] = out[j]!;
      out[j] = tmp;
    }
    return out;
  };

  const pick = <T,>(items: readonly T[]): T => {
    if (items.length === 0) throw new Error('pick() 不能用于空数组');
    return items[int(items.length)]!;
  };

  return { next, int, shuffle, pick, snapshot: () => ({ a }) };
}

/** 生成一个新的随机种子字符串（仅用于「新游戏」时取种子，可用 Date.now + Math.random 混合） */
export function newSeed(): string {
  const t = Date.now().toString(36);
  const r = Math.floor(Math.random() * 0xffffffff).toString(36);
  return `${t}-${r}`;
}
