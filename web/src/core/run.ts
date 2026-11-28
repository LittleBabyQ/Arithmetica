import { CONFIG, ROUND_COUNT, roundReward, sellPriceOf, targetOf } from '../data/config';
import { THEOREM_BY_ID } from '../data/theorems';
import { OPERATOR_BY_ID } from '../data/operators';
import { applyOperator, buildInitialDeck, deckDistribution, operatorTargetError } from './deck';
import { commitDiscard, commitPlay, equip, resetRoundState, unequip } from './commit';
import { buildRuleset } from './rules';
import { modifiersForRound } from '../data/bosses';
import { evaluate } from './scoring';
import { createRng, newSeed, type RngState } from './rng';
import { REFRESH_COST, rollShop } from './shop';
import type {
  Card,
  CardId,
  EquippedTheorem,
  OperatorId,
  Phase,
  ScoreResult,
  ShopOffer,
  TheoremId,
} from './types';

export const SAVE_VERSION = CONFIG.save.version;

/** 一局游戏的完整状态（可序列化，读写存档用） */
export interface RunState {
  version: number;
  seed: string;
  rngState: RngState;
  nextCardId: number;
  phase: Phase;
  round: number;
  /** 本轮得分 */
  score: number;
  /** 本局累计得分 */
  lifetimeScore: number;
  /** 本局最高单次得分 */
  bestHandScore: number;
  /** 最近一次出牌得分 */
  lastHandScore: number;
  gold: number;
  playsLeft: number;
  discardsLeft: number;
  freeDiscardsLeft: number;
  /** 永久牌库（模板） */
  deck: Card[];
  drawPile: Card[];
  hand: Card[];
  spentPile: Card[];
  selectedIds: CardId[];
  theorems: EquippedTheorem[];
  operatorPurchases: Record<string, number>;
  shopOffers: ShopOffer[];
  elapsedMs: number;
  lastResult: ScoreResult | null;
}

export type ActionResult = { ok: true; state: RunState } | { ok: false; error: string };

const ok = (state: RunState): ActionResult => ({ ok: true, state });
const fail = (error: string): ActionResult => ({ ok: false, error });

// ————————————————————— 只读派生 —————————————————————

export function currentTarget(state: RunState): number {
  return targetOf(Math.min(state.round, ROUND_COUNT));
}

export function rulesOf(state: RunState) {
  return buildRuleset(state.theorems, modifiersForRound(state.round));
}

export function handLimitOf(state: RunState): number {
  return rulesOf(state).handLimit;
}

export function playLimitOf(state: RunState): number {
  return rulesOf(state).playLimit;
}

export function selectedCards(state: RunState): Card[] {
  return state.selectedIds
    .map((id) => state.hand.find((c) => c.id === id))
    .filter((c): c is Card => c !== undefined);
}

/** 预览：与出牌使用同一个引擎，纯函数，不改变状态、不消耗随机数 */
export function previewSelection(state: RunState): ScoreResult {
  return evaluate(selectedCards(state), {
    theorems: state.theorems,
    playsLeft: state.playsLeft,
    modifiers: modifiersForRound(state.round),
  });
}

export function canSelectMore(state: RunState): boolean {
  return state.selectedIds.length < playLimitOf(state);
}

export function playDisabledReason(state: RunState): string | null {
  if (state.phase !== 'PLAYING') return '当前不在出牌阶段';
  if (state.selectedIds.length === 0) return '请先选择要出的牌';
  const result = previewSelection(state);
  if (!result.valid) return result.errors[0] ?? '无法出牌';
  if (state.playsLeft <= 0) return '本轮出牌次数已用完';
  return null;
}

export function discardDisabledReason(state: RunState): string | null {
  if (state.phase !== 'PLAYING') return '当前不在出牌阶段';
  if (rulesOf(state).noDiscard) return '本轮的悖论禁止弃牌';
  if (state.selectedIds.length === 0) return '请先选择要弃的牌';
  if (state.selectedIds.length > CONFIG.maxDiscardPerAction) {
    return `单次弃牌最多 ${CONFIG.maxDiscardPerAction} 张`;
  }
  if (state.drawPile.length === 0) return '抽牌堆已空，无法弃牌';
  if (state.freeDiscardsLeft === 0 && state.discardsLeft === 0) return '本轮弃牌次数已用完';
  return null;
}

export function deckOf(state: RunState): readonly Card[] {
  return state.deck;
}

export function distributionOf(state: RunState): number[] {
  return deckDistribution(state.deck);
}

// ————————————————————— 生命周期 —————————————————————

function withHandRefill(state: RunState, limit: number): RunState {
  const need = Math.max(0, limit - state.hand.length);
  if (need === 0) return state;
  const take = state.drawPile.slice(0, need);
  return {
    ...state,
    hand: [...state.hand, ...take],
    drawPile: state.drawPile.slice(take.length),
  };
}

/** 开一局新游戏（第一轮的抽牌在这里消耗随机数） */
export function createRun(seed: string = newSeed()): RunState {
  const rng = createRng(seed);
  const { cards, nextCardId } = buildInitialDeck();
  const rules = buildRuleset([], modifiersForRound(1));
  const shuffled = rng.shuffle(cards);
  const hand = shuffled.slice(0, rules.handLimit);
  const drawPile = shuffled.slice(hand.length);

  return {
    version: SAVE_VERSION,
    seed,
    rngState: rng.snapshot(),
    nextCardId,
    phase: 'PLAYING',
    round: 1,
    score: 0,
    lifetimeScore: 0,
    bestHandScore: 0,
    lastHandScore: 0,
    gold: CONFIG.startingGold,
    playsLeft: CONFIG.playsPerRound,
    discardsLeft: CONFIG.discardsPerRound,
    freeDiscardsLeft: rules.freeDiscardsPerRound,
    deck: cards,
    drawPile,
    hand,
    spentPile: [],
    selectedIds: [],
    theorems: [],
    operatorPurchases: {},
    shopOffers: [],
    elapsedMs: 0,
    lastResult: null,
  };
}

/** 记录本局用时（暂停/后台不计时由调用方控制） */
export function addPlaytime(state: RunState, ms: number): RunState {
  if (!Number.isFinite(ms) || ms <= 0) return state;
  return { ...state, elapsedMs: state.elapsedMs + Math.round(ms) };
}

// ————————————————————— 选牌 —————————————————————

export function toggleSelect(state: RunState, cardId: CardId): ActionResult {
  if (state.phase !== 'PLAYING') return fail('当前不在出牌阶段');
  if (!state.hand.some((c) => c.id === cardId)) return fail('这张牌不在手牌中');

  if (state.selectedIds.includes(cardId)) {
    return ok({ ...state, selectedIds: state.selectedIds.filter((id) => id !== cardId) });
  }
  if (state.selectedIds.length >= playLimitOf(state)) {
    return fail(`单次最多选择 ${playLimitOf(state)} 张`);
  }
  return ok({ ...state, selectedIds: [...state.selectedIds, cardId] });
}

export function clearSelection(state: RunState): RunState {
  if (state.selectedIds.length === 0) return state;
  return { ...state, selectedIds: [] };
}

// ————————————————————— 出牌 / 弃牌 —————————————————————

export function playSelected(state: RunState): ActionResult {
  const reason = playDisabledReason(state);
  if (reason) return fail(reason);

  const selected = selectedCards(state);
  const modifiers = modifiersForRound(state.round);
  const result = evaluate(selected, {
    theorems: state.theorems,
    playsLeft: state.playsLeft,
    modifiers,
  });
  if (!result.valid) return fail(result.errors.join('；'));

  const rules = buildRuleset(state.theorems, modifiers);
  const theorems = commitPlay(state.theorems, result, { resetCombo: rules.resetCombo });
  const playsLeft = state.playsLeft - 1;
  const score = state.score + result.score;

  let next: RunState = {
    ...state,
    hand: state.hand.filter((c) => !state.selectedIds.includes(c.id)),
    spentPile: [...state.spentPile, ...selected],
    selectedIds: [],
    playsLeft,
    score,
    lifetimeScore: state.lifetimeScore + result.score,
    bestHandScore: Math.max(state.bestHandScore, result.score),
    lastHandScore: result.score,
    theorems,
    lastResult: result,
  };

  const target = currentTarget(state);

  if (score >= target) {
    next = {
      ...next,
      gold: next.gold + roundReward(playsLeft),
      phase: state.round >= ROUND_COUNT ? 'VICTORY' : 'ROUND_CLEAR',
    };
    return ok(next);
  }

  if (playsLeft <= 0) return ok({ ...next, phase: 'DEFEAT' });

  next = withHandRefill(next, buildRuleset(theorems, modifiers).handLimit);
  if (next.hand.length === 0 && next.drawPile.length === 0) return ok({ ...next, phase: 'DEFEAT' });
  return ok(next);
}

export function discardSelected(state: RunState): ActionResult {
  const reason = discardDisabledReason(state);
  if (reason) return fail(reason);

  const selected = selectedCards(state);
  if (selected.length === 0) return fail('请先选择要弃的牌');

  let freeDiscardsLeft = state.freeDiscardsLeft;
  let discardsLeft = state.discardsLeft;
  if (freeDiscardsLeft > 0) freeDiscardsLeft -= 1;
  else if (discardsLeft > 0) discardsLeft -= 1;
  else return fail('本轮弃牌次数已用完');

  const theorems = commitDiscard(state.theorems);

  let next: RunState = {
    ...state,
    hand: state.hand.filter((c) => !state.selectedIds.includes(c.id)),
    spentPile: [...state.spentPile, ...selected],
    selectedIds: [],
    freeDiscardsLeft,
    discardsLeft,
    theorems,
    lastResult: null,
  };

  next = withHandRefill(next, buildRuleset(theorems, modifiersForRound(state.round)).handLimit);
  if (next.hand.length === 0 && next.drawPile.length === 0) return ok({ ...next, phase: 'DEFEAT' });
  return ok(next);
}

// ————————————————————— 轮次 / 商店 —————————————————————

export function enterShop(state: RunState): ActionResult {
  if (state.phase !== 'ROUND_CLEAR') return fail('当前不是轮次结算阶段');
  const rng = createRng(state.rngState);
  const offers = rollShop(rng, {
    owned: state.theorems.map((t) => t.id),
    purchases: state.operatorPurchases,
    keep: [],
  });
  return ok({ ...state, phase: 'SHOP', shopOffers: offers, rngState: rng.snapshot() });
}

export function nextRound(state: RunState): ActionResult {
  if (state.phase !== 'SHOP') return fail('当前不是商店阶段');
  const round = state.round + 1;
  if (round > ROUND_COUNT) return fail('已经是最后一轮');

  const theorems = resetRoundState(state.theorems);
  const rules = buildRuleset(theorems, modifiersForRound(round));
  const rng = createRng(state.rngState);
  const shuffled = rng.shuffle(state.deck);
  const hand = shuffled.slice(0, rules.handLimit);

  return ok({
    ...state,
    phase: 'PLAYING',
    round,
    score: 0,
    lastHandScore: 0,
    playsLeft: CONFIG.playsPerRound,
    discardsLeft: CONFIG.discardsPerRound,
    freeDiscardsLeft: rules.freeDiscardsPerRound,
    hand,
    drawPile: shuffled.slice(hand.length),
    spentPile: [],
    selectedIds: [],
    theorems,
    shopOffers: [],
    rngState: rng.snapshot(),
    lastResult: null,
  });
}

export function buyTheorem(state: RunState, offerId: string): ActionResult {
  if (state.phase !== 'SHOP') return fail('只能在商店购买');
  const offer = state.shopOffers.find((o) => o.id === offerId);
  if (!offer) return fail('商品不存在');
  if (offer.kind !== 'theorem') return fail('这不是定理商品');
  if (offer.sold) return fail('该商品已售出');

  const id = offer.refId as TheoremId;
  if (state.theorems.some((t) => t.id === id)) return fail('已经持有该定理');
  if (state.theorems.length >= CONFIG.theoremSlots) return fail(`定理槽位已满（${CONFIG.theoremSlots}）`);
  if (state.gold < offer.price) return fail(`金币不足（需要 ${offer.price}）`);

  return ok({
    ...state,
    gold: state.gold - offer.price,
    theorems: equip(state.theorems, id),
    shopOffers: state.shopOffers.map((o) => (o.id === offerId ? { ...o, sold: true } : o)),
  });
}

export function sellTheorem(state: RunState, theoremId: TheoremId): ActionResult {
  if (state.phase !== 'SHOP') return fail('只能在商店出售定理');
  if (!state.theorems.some((t) => t.id === theoremId)) return fail('没有持有该定理');

  const refund = sellPriceOf(THEOREM_BY_ID[theoremId].price);
  return ok({
    ...state,
    gold: state.gold + refund,
    theorems: unequip(state.theorems, theoremId),
  });
}

export function refreshShop(state: RunState): ActionResult {
  if (state.phase !== 'SHOP') return fail('只能在商店刷新');
  if (state.gold < REFRESH_COST) return fail(`金币不足（刷新需要 ${REFRESH_COST}）`);

  const rng = createRng(state.rngState);
  const offers = rollShop(rng, {
    owned: state.theorems.map((t) => t.id),
    purchases: state.operatorPurchases,
    keep: state.shopOffers,
  });

  return ok({
    ...state,
    gold: state.gold - REFRESH_COST,
    shopOffers: offers,
    rngState: rng.snapshot(),
  });
}

export function buyOperator(
  state: RunState,
  offerId: string,
  cardId: CardId,
  newValue?: number,
): ActionResult {
  if (state.phase !== 'SHOP') return fail('只能在商店使用算符');
  const offer = state.shopOffers.find((o) => o.id === offerId);
  if (!offer) return fail('商品不存在');
  if (offer.kind !== 'operator') return fail('这不是算符商品');
  if (offer.sold) return fail('该商品已售出');
  if (state.gold < offer.price) return fail(`金币不足（需要 ${offer.price}）`);

  const op = offer.refId as OperatorId;
  const targetError = operatorTargetError(op, state.deck, cardId, newValue);
  if (targetError) return fail(targetError);

  const { cards, nextCardId } = applyOperator(state.deck, op, cardId, state.nextCardId, newValue);

  return ok({
    ...state,
    gold: state.gold - offer.price,
    deck: cards,
    nextCardId,
    operatorPurchases: {
      ...state.operatorPurchases,
      [op]: (state.operatorPurchases[op] ?? 0) + 1,
    },
    shopOffers: state.shopOffers.map((o) => (o.id === offerId ? { ...o, sold: true } : o)),
  });
}

/** 算符购买前的目标合法性检查（供界面实时提示，不改变状态） */
export function operatorPreviewError(
  state: RunState,
  op: OperatorId,
  cardId: CardId,
  newValue?: number,
): string | null {
  return operatorTargetError(op, state.deck, cardId, newValue);
}

/** 进入商店后当前能否负担刷新 */
export function canRefresh(state: RunState): boolean {
  return state.phase === 'SHOP' && state.gold >= REFRESH_COST;
}

/** 商店里是否还有可买的商品 */
export function hasUnsoldOffers(state: RunState): boolean {
  return state.shopOffers.some((o) => !o.sold);
}
