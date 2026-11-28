import { CONFIG } from '../data/config';
import { SAVE_VERSION, type RunState } from './run';

/** 只依赖最小存储接口，便于在 Web / WebView / 测试里复用 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SAVE_KEY = CONFIG.save.key;

export type LoadResult =
  | { status: 'ok'; state: RunState }
  | { status: 'none' }
  | { status: 'incompatible'; version: number | null }
  | { status: 'corrupt' };

function looksLikeRun(value: unknown): value is RunState {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<RunState>;
  return (
    typeof v.round === 'number' &&
    typeof v.score === 'number' &&
    typeof v.gold === 'number' &&
    typeof v.phase === 'string' &&
    Array.isArray(v.deck) &&
    Array.isArray(v.hand) &&
    Array.isArray(v.drawPile) &&
    Array.isArray(v.spentPile) &&
    Array.isArray(v.theorems) &&
    typeof v.rngState === 'object' &&
    v.rngState !== null
  );
}

export function saveRun(state: RunState, storage: StorageLike): boolean {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify({ ...state, version: SAVE_VERSION }));
    return true;
  } catch {
    return false;
  }
}

export function loadRun(storage: StorageLike): LoadResult {
  const raw = storage.getItem(SAVE_KEY);
  if (!raw) return { status: 'none' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 'corrupt' };
  }

  if (typeof parsed !== 'object' || parsed === null) return { status: 'corrupt' };
  const version = (parsed as { version?: unknown }).version;
  if (version !== SAVE_VERSION) {
    return { status: 'incompatible', version: typeof version === 'number' ? version : null };
  }
  if (!looksLikeRun(parsed)) return { status: 'corrupt' };

  return { status: 'ok', state: parsed };
}

export function clearRun(storage: StorageLike): void {
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    /* 忽略：清理失败不影响游戏 */
  }
}

/** 浏览器环境下的存储实现；不可用时返回 null（隐私模式等） */
export function browserStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const probe = '__arithmetica_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return localStorage;
  } catch {
    return null;
  }
}
