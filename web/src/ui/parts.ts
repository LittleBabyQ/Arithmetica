import { bossForRound } from '../data/bosses';
import { CONFIG, ROUND_COUNT, isBossRound, roundLabel, sellPriceOf, targetOf } from '../data/config';
import { OPERATOR_BY_ID } from '../data/operators';
import { THEOREM_BY_ID } from '../data/theorems';
import { patternName } from '../data/patterns';
import { hasDigitArt, makeIcon } from './asset';
import { fmtInt } from './dom';
import { h } from './dom';
import {
  currentTarget,
  discardDisabledReason,
  playDisabledReason,
  previewSelection,
  type RunState,
} from '../core/run';
import type { Card, EquippedTheorem } from '../core/types';
import type { AppApi } from './types';

/** 单张数字牌 */
export function cardEl(
  card: Card,
  opts: { selected?: boolean; order?: number; disabled?: boolean; onClick?: () => void } = {},
): HTMLButtonElement {
  const art = hasDigitArt(card.value);
  const el = h('button', {
    class: `card${art ? ' has-art' : ''}${opts.selected ? ' selected' : ''}${opts.disabled ? ' dim' : ''}`,
    attrs: {
      type: 'button',
      'data-card': card.id,
      'data-value': String(card.value),
      'aria-pressed': opts.selected ? 'true' : 'false',
      'aria-label': `数字 ${card.value}${opts.order ? `，第 ${opts.order} 张` : ''}`,
      disabled: opts.disabled ? 'true' : 'false',
    },
    on: opts.onClick ? { click: opts.onClick } : {},
  });
  el.style.setProperty('--card-face-image', `var(--img-digit-${card.value}, none)`);
  el.appendChild(h('span', { class: 'corner tl', text: String(card.value) }));
  el.appendChild(h('span', { class: 'value', text: String(card.value) }));
  el.appendChild(h('span', { class: 'corner br', text: String(card.value) }));
  if (opts.order) el.appendChild(h('span', { class: 'order', text: String(opts.order) }));
  return el;
}

/** 顶部信息条 */
export function topBar(api: AppApi): HTMLElement {
  const run = api.run;
  const bar = h('header', { class: `topbar${run ? '' : ' plain'}` });

  const brand = h('div', { class: 'brand' });
  brand.append(h('span', { text: '数术' }), h('span', { class: 'latin', text: 'Arithmetica' }));
  bar.appendChild(brand);

  if (run) {
    const meta = h('div', { class: 'meta' });
    const boss = bossForRound(run.round);
    meta.append(
      h('span', { class: `chip${boss ? ' boss-chip' : ''}` }, roundLabel(run.round)),
      h('span', { class: 'chip' }, '金币 ', h('b', { text: fmtInt(run.gold) })),
      h('span', { class: 'chip' }, '用时 ', h('b', { text: '', attrs: { 'data-clock': '1' } })),
    );
    if (boss) {
      meta.appendChild(h('span', { class: 'chip boss-chip', text: `悖论 · ${boss.name}` }));
    }
    bar.appendChild(meta);
  }

  const tools = h('div', { class: 'tools' });
  tools.append(
    h('button', { class: 'tbtn', text: '牌型图鉴', attrs: { type: 'button' }, on: { click: () => api.openCodex() } }),
    h('button', { class: 'tbtn', text: '规则', attrs: { type: 'button' }, on: { click: () => api.openRules() } }),
    h('button', { class: 'tbtn', text: '菜单 Esc', attrs: { type: 'button' }, on: { click: () => api.openPause() } }),
  );
  bar.appendChild(tools);

  return bar;
}

/** 定理槽位条 */
export function theoremBar(run: RunState, onClick?: (id: string) => void): HTMLElement {
  const wrap = h('section', { class: 'theorems', attrs: { 'aria-label': '定理' } });
  for (let i = 0; i < CONFIG.theoremSlots; i++) {
    const thm = run.theorems[i];
    if (!thm) {
      wrap.appendChild(h('div', { class: 'theorem-slot empty', text: '空槽位' }));
      continue;
    }
    wrap.appendChild(theoremSlot(thm, onClick));
  }
  return wrap;
}

export function theoremSlot(thm: EquippedTheorem, onClick?: (id: string) => void): HTMLButtonElement {
  const def = THEOREM_BY_ID[thm.id];
  const el = h('button', {
    class: 'theorem-slot filled',
    attrs: { type: 'button', title: def.text },
    on: onClick ? { click: () => onClick(thm.id) } : {},
  });
  el.appendChild(makeIcon(def.icon, 'icon'));
  const info = h('div');
  info.append(h('span', { class: 'tname', text: def.name }));
  const state = theoremStateLabel(thm);
  if (state) info.append(h('span', { class: 'tstate', text: state }));
  el.appendChild(info);
  return el;
}

/** 定理当前的成长状态摘要（没有成长则不显示） */
export function theoremStateLabel(thm: EquippedTheorem): string {
  switch (thm.id) {
    case 'simplicity': {
      const n = Number(thm.state.sumBonus ?? 0);
      return n > 0 ? `和式 +${n}` : '';
    }
    case 'delayed': {
      const n = Number(thm.state.accum ?? 0);
      return n > 0 ? `累积 +${n}` : '';
    }
    case 'induction': {
      const n = Number(thm.state.streak ?? 0);
      return n > 0 ? `连击 ${n}` : '';
    }
    default:
      return '';
  }
}

/** 分数与进度 */
export function scoreBlock(run: RunState): HTMLElement {
  const target = currentTarget(run);
  const pct = Math.max(0, Math.min(100, (run.score / target) * 100));
  const node = h('div');
  const line = h('div', { class: 'scoreline' });
  line.append(
    h('span', { class: 'label', text: '本轮得分' }),
    h('span', { class: 'now', text: fmtInt(run.score) }),
    h('span', { class: 'of', text: `/ 目标 ${fmtInt(target)}` }),
  );
  node.appendChild(line);
  const bar = h('div', { class: 'bar', attrs: { role: 'progressbar', 'aria-valuenow': String(Math.round(pct)), 'aria-valuemax': '100' } });
  bar.appendChild(h('i', { style: { width: `${pct}%` } }));
  node.appendChild(bar);
  return node;
}

/** 资源计数 */
export function counters(run: RunState): HTMLElement {
  const wrap = h('div', { class: 'counters' });
  const discards = run.freeDiscardsLeft + run.discardsLeft;
  wrap.append(
    h('span', { class: 'chip' }, '出牌 ', h('b', { text: `${run.playsLeft}` }), `/${CONFIG.playsPerRound}`),
    h('span', { class: 'chip' }, '弃牌 ', h('b', { text: `${discards}` })),
    h('span', { class: 'chip' }, '抽牌堆 ', h('b', { text: `${run.drawPile.length}` })),
    h('span', { class: 'chip' }, '手牌 ', h('b', { text: `${run.hand.length}` })),
  );
  return wrap;
}

/** 预览区：选中序列、匹配牌型、基础点数×倍率 */
export function previewBlock(api: AppApi): HTMLElement {
  const run = api.run;
  if (!run) return h('div');
  const result = previewSelection(run);
  const selected = run.selectedIds
    .map((id) => run.hand.find((c) => c.id === id))
    .filter((c): c is Card => Boolean(c));

  const box = h('div', { class: 'preview' });

  const seq = h('div', { class: 'preview-seq', attrs: { 'aria-label': '出牌顺序' } });
  if (selected.length === 0) {
    seq.appendChild(h('span', { class: 'hint', text: '点击手牌加入出牌序列；再次点击可取消' }));
  } else {
    selected.forEach((c) => seq.appendChild(h('span', { class: 'seq-chip', text: String(c.value) })));
  }
  box.appendChild(seq);

  const matches = h('div', { class: 'matches' });
  if (selected.length === 0) {
    matches.appendChild(h('span', { class: 'hint', text: '任意单张都是合法牌型（单数）' }));
  } else if (result.matches.length === 0) {
    matches.appendChild(h('span', { class: 'match muted', text: '未形成有效牌型' }));
  } else {
    for (const m of result.matches) {
      const cls = `match${m.id === result.primary ? ' primary' : ''}${m.extraProofActive ? '' : ' muted'}`;
      matches.appendChild(
        h('span', { class: cls, text: patternName(m.id), title: `基础倍率 ${m.baseMultiplier}` }),
      );
    }
  }
  box.appendChild(matches);

  // 三行固定结构：序列 / 匹配 / 公式 + 说明（说明独立成行，避免撑高面板）
  const formula = h('div', { class: 'formula' });
  const formulaMain = h('div', { class: 'formula-main' });
  const formulaNote = h('div', { class: 'formula-note' });

  if (selected.length === 0) {
    formulaMain.appendChild(h('span', { class: 'hint', text: '选择 1–5 张牌查看得分预览' }));
  } else if (!result.valid) {
    formulaMain.append(
      h('span', { text: `${fmtInt(result.basePoints)} 点` }),
      h('span', { class: 'reason', text: result.errors.join('；') }),
    );
  } else {
    formulaMain.append(
      h('span', { text: `${fmtInt(result.basePoints)}` }),
      h('span', { text: '×' }),
      h('span', { text: `${result.multiplier}` }),
      h('span', { text: '=' }),
      h('span', { class: 'score', text: fmtInt(result.score) }),
    );
    if (result.extraProofsRaw > result.extraProofs) {
      formulaNote.textContent = `额外证明已达上限 +${result.extraProofs}（本可 +${result.extraProofsRaw}）`;
    }
  }
  formula.append(formulaMain, formulaNote);
  box.appendChild(formula);

  return box;
}

/** 手牌区 */
export function handBlock(api: AppApi): HTMLElement {
  const run = api.run;
  const wrap = h('div', { class: 'hand', attrs: { 'aria-label': '手牌' } });
  if (!run) return wrap;
  run.hand.forEach((card, index) => {
    const order = run.selectedIds.indexOf(card.id);
    const el = cardEl(card, {
      selected: order >= 0,
      order: order >= 0 ? order + 1 : undefined,
      disabled: api.busy,
      onClick: () => api.select(card.id),
    });
    el.style.setProperty('--i', String(index));
    wrap.appendChild(el);
  });
  return wrap;
}

/** 出牌/弃牌/清空按钮 */
export function actionBlock(api: AppApi): HTMLElement {
  const run = api.run;
  const wrap = h('div', { class: 'actions' });
  wrap.dataset.slot = 'actions';
  if (!run) return wrap;

  const selectedCount = run.selectedIds.length;
  const preview = previewSelection(run);
  const playReason = playDisabledReason(run);
  const discardReason = discardDisabledReason(run);

  const playBtn = h('button', {
    class: 'btn primary',
    attrs: { type: 'button', disabled: playReason || api.busy ? 'true' : 'false', title: playReason ?? '' },
    on: { click: () => api.play() },
  });
  playBtn.append(
    document.createTextNode(preview.valid && selectedCount > 0 ? `出牌 +${fmtInt(preview.score)}` : '出牌'),
    h('span', { class: 'sub', text: playReason ?? `${selectedCount} 张 · 剩余 ${run.playsLeft} 次` }),
  );

  const discardBtn = h('button', {
    class: 'btn',
    attrs: { type: 'button', disabled: discardReason || api.busy ? 'true' : 'false', title: discardReason ?? '' },
    on: { click: () => api.discard() },
  });
  const discardsLeft = run.freeDiscardsLeft + run.discardsLeft;
  discardBtn.append(
    document.createTextNode('弃牌'),
    h('span', { class: 'sub', text: discardReason ?? `剩余 ${discardsLeft} 次` }),
  );

  const clearBtn = h('button', {
    class: 'btn ghost',
    text: '清空',
    attrs: { type: 'button', disabled: selectedCount === 0 || api.busy ? 'true' : 'false' },
    on: { click: () => api.clearSelection() },
  });

  const deckBtn = h('button', {
    class: 'btn ghost',
    text: '牌库',
    attrs: { type: 'button' },
    on: { click: () => api.openDeck() },
  });

  const detailBtn = h('button', {
    class: 'btn ghost',
    text: '计分明细',
    attrs: { type: 'button', disabled: run.lastResult ? 'false' : 'true' },
    on: { click: () => api.openBreakdown() },
  });

  wrap.append(clearBtn, discardBtn, playBtn, deckBtn, detailBtn);
  return wrap;
}

/** 小工具：目标分数展示（商店/结算共用） */
export function targetLabel(round: number): string {
  return fmtInt(targetOf(Math.min(round, ROUND_COUNT)));
}

export function sellRefund(id: string): number {
  return sellPriceOf(THEOREM_BY_ID[id as keyof typeof THEOREM_BY_ID].price);
}

export function operatorName(id: string): string {
  return OPERATOR_BY_ID[id as keyof typeof OPERATOR_BY_ID]?.name ?? id;
}
