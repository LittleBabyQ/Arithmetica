import type { CardId, OperatorId, TheoremId } from '../core/types';
import type { RunState } from '../core/run';

export type CodexTab = 'patterns' | 'theorems' | 'operators';

/** 视图层需要的应用能力（由 ui/app.ts 实现） */
export interface AppApi {
  readonly run: RunState | null;
  readonly busy: boolean;
  select(cardId: CardId): void;
  clearSelection(): void;
  play(): void;
  discard(): void;
  enterShop(): void;
  nextRound(): void;
  buyTheorem(offerId: string): void;
  sellTheorem(id: TheoremId): void;
  refreshShop(): void;
  pickOperator(offerId: string, op: OperatorId): void;
  openCodex(tab?: CodexTab): void;
  openRules(): void;
  openPause(): void;
  openDeck(): void;
  openBreakdown(): void;
  newRun(): void;
  continueRun(): void;
  toTitle(): void;
  restart(): void;
  toggleSound(): void;
  soundEnabled(): boolean;
}
