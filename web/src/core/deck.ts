import { CONFIG } from '../data/config';
import type { Card, CardId, OperatorId } from './types';

/** 构建标准牌库：每个数字 4 张，ID 唯一且可预测（便于测试与存档） */
export function buildInitialDeck(): { cards: Card[]; nextCardId: number } {
  const cards: Card[] = [];
  let next = 1;
  for (const digit of CONFIG.digits) {
    for (let i = 0; i < CONFIG.initialCopiesPerDigit; i++) {
      cards.push({ id: `c${next}`, value: digit });
      next += 1;
    }
  }
  return { cards, nextCardId: next };
}

export function findCard(cards: readonly Card[], id: CardId): Card | undefined {
  return cards.find((c) => c.id === id);
}

/**
 * 检查算符对目标牌是否合法。返回错误文案，合法则返回 null。
 * 纯函数，不修改任何东西；牌库容量限制同时校验。
 */
export function operatorTargetError(
  op: OperatorId,
  deck: readonly Card[],
  cardId: CardId,
  newValue?: number,
): string | null {
  const card = findCard(deck, cardId);
  if (!card) return '找不到这张牌';

  switch (op) {
    case 'increment':
      return card.value <= 8 ? null : '这张牌已经是 9，无法再 +1';
    case 'decrement':
      return card.value >= 1 ? null : '这张牌已经是 0，无法再 −1';
    case 'invert':
      return null;
    case 'duplicate':
      return deck.length < CONFIG.deckMax ? null : `牌库已满（${CONFIG.deckMax} 张）`;
    case 'eliminate':
      return deck.length > CONFIG.deckMin ? null : `牌库已到下限（${CONFIG.deckMin} 张）`;
    case 'transform': {
      if (newValue === undefined || !Number.isInteger(newValue) || newValue < 0 || newValue > 9) {
        return '请指定 0–9 的目标数字';
      }
      return newValue === card.value ? '目标数字必须与原数字不同' : null;
    }
    default:
      return '未知算符';
  }
}

/**
 * 应用算符：返回新的牌库与新 ID 计数。调用前必须先用 operatorTargetError 校验。
 */
export function applyOperator(
  deck: readonly Card[],
  op: OperatorId,
  cardId: CardId,
  nextCardId: number,
  newValue?: number,
): { cards: Card[]; nextCardId: number } {
  const cards = deck.map((c) => ({ ...c }));
  const index = cards.findIndex((c) => c.id === cardId);
  if (index < 0) return { cards, nextCardId };

  const card = cards[index]!;
  switch (op) {
    case 'increment':
      cards[index] = { id: card.id, value: card.value + 1 };
      break;
    case 'decrement':
      cards[index] = { id: card.id, value: card.value - 1 };
      break;
    case 'invert':
      cards[index] = { id: card.id, value: 9 - card.value };
      break;
    case 'transform':
      cards[index] = { id: card.id, value: newValue ?? card.value };
      break;
    case 'duplicate':
      cards.push({ id: `c${nextCardId}`, value: card.value });
      return { cards, nextCardId: nextCardId + 1 };
    case 'eliminate':
      cards.splice(index, 1);
      break;
    default:
      break;
  }
  return { cards, nextCardId };
}

/** 牌库分布：每个数字的张数 */
export function deckDistribution(cards: readonly Card[]): number[] {
  const out = new Array<number>(10).fill(0);
  for (const c of cards) {
    if (c.value >= 0 && c.value <= 9) out[c.value] = (out[c.value] ?? 0) + 1;
  }
  return out;
}
