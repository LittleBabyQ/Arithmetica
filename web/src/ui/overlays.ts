import { CONFIG, ROUND_COUNT, sellPriceOf, targetOf } from '../data/config';
import { OPERATORS, OPERATOR_BY_ID } from '../data/operators';
import { PATTERNS, patternName } from '../data/patterns';
import { THEOREMS, THEOREM_BY_ID } from '../data/theorems';
import { operatorTargetError } from '../core/deck';
import { evaluate } from '../core/scoring';
import type { RunState } from '../core/run';
import type { Card, OperatorId, ScoreResult, ShopOffer, TheoremState } from '../core/types';
import { makeIcon } from './asset';
import { button, clear, fmtInt, fmtTime, h } from './dom';
import type { CodexTab } from './types';

export function sheet(title: string, opts: { wide?: boolean; onClose?: () => void } = {}): {
  root: HTMLElement;
  body: HTMLElement;
} {
  const body = h('div');
  const root = h('div', { class: `sheet${opts.wide ? ' wide' : ''}`, attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': title } });
  const head = h('div');
  if (opts.onClose) {
    head.appendChild(
      h('button', { class: 'close-x', text: '✕', attrs: { type: 'button', 'aria-label': '关闭' }, on: { click: opts.onClose } }),
    );
  }
  head.appendChild(h('h2', { text: title }));
  root.append(head, body);
  return { root, body };
}

export function overlay(content: HTMLElement): HTMLElement {
  return h('div', { class: 'overlay' }, content);
}

// ————————————————————— 上一手计分明细 —————————————————————

export function breakdownBody(result: ScoreResult | null): HTMLElement {
  const wrap = h('div');
  if (!result) {
    wrap.appendChild(h('p', { text: '还没有出过牌。出牌后这里会展示逐项计分明细。' }));
    return wrap;
  }
  wrap.appendChild(
    h('p', {
      text: result.valid
        ? `本次出牌得分 ${fmtInt(result.score)}（基础点数 ${fmtInt(result.basePoints)} × 倍率 ${result.multiplier}）。`
        : '这次出牌没有形成有效牌型，因此不计分。',
    }),
  );
  const rows = h('div', { class: 'rows' });
  for (const entry of result.breakdown) {
    const row = h('div', { class: 'row' });
    row.append(
      h('span', {
        text: entry.label + (entry.note ? ` · ${entry.note}` : ''),
        style: entry.kind === 'info' ? 'color:var(--ink-soft)' : '',
      }),
      entry.kind === 'info'
        ? h('span', { text: '' })
        : h('b', { text: entry.kind === 'mult' ? `×${entry.value}` : `+${entry.value}` }),
    );
    rows.appendChild(row);
  }
  wrap.appendChild(rows);
  return wrap;
}

// ————————————————————— 图鉴 —————————————————————

export function codexBody(run: RunState | null, tab: CodexTab, onTab: (t: CodexTab) => void): HTMLElement {
  const wrap = h('div');

  const tabs = h('div', { class: 'tabs' });
  const items: [CodexTab, string][] = [
    ['patterns', '牌型'],
    ['theorems', '定理'],
    ['operators', '算符'],
  ];
  for (const [key, label] of items) {
    tabs.appendChild(
      h('button', {
        class: `tab${tab === key ? ' active' : ''}`,
        text: label,
        attrs: { type: 'button' },
        on: { click: () => onTab(key) },
      }),
    );
  }
  wrap.appendChild(tabs);

  const list = h('div', { class: 'codex-list' });

  if (tab === 'patterns') {
    const sumBonus = Number(
      run?.theorems.find((t) => t.id === 'simplicity')?.state.sumBonus ?? 0,
    );
    for (const p of PATTERNS) {
      const modified: string[] = [];
      if (p.id === 'sum' && sumBonus > 0) modified.push(`大道至简 +${sumBonus} → ${p.base + sumBonus}`);
      if (p.id === 'consecutive' && run?.theorems.some((t) => t.id === 'cyclic_axis')) modified.push('循环数轴已启用');
      if (p.id === 'prime' && run?.theorems.some((t) => t.id === 'redefine')) modified.push('重新定义：含 1');
      if (p.id === 'congruent') {
        const unlocked = run?.theorems.some((t) => t.id === 'modulo_world');
        if (!unlocked) modified.push('未解锁（需「模数世界」）');
      }
      const item = h('div', { class: 'codex-item' });
      const head = h('div', { class: 'head' });
      head.append(
        makeIcon(p.icon, 'icon'),
        h('span', { class: 'name', text: p.name }),
        h('span', { class: 'base', text: `×${p.base}` }),
      );
      item.append(head, h('div', { class: 'cond', text: p.condition }), h('div', { class: 'ex', text: `例：${p.example}${p.orderFree ? '（与顺序无关）' : '（按出牌顺序判定）'}` }));
      if (modified.length > 0) item.appendChild(h('div', { class: 'ex', text: modified.join('；') }));
      list.appendChild(item);
    }
  }

  if (tab === 'theorems') {
    for (const t of THEOREMS) {
      const owned = run?.theorems.find((x) => x.id === t.id);
      const item = h('div', { class: 'codex-item' });
      const head = h('div', { class: 'head' });
      head.append(makeIcon(t.icon, 'icon'), h('span', { class: 'name', text: t.name }), h('span', { class: 'base', text: `◉ ${t.price}` }));
      item.append(head, h('div', { class: 'cond', text: t.text }));
      if (owned) item.appendChild(h('div', { class: 'ex', text: stateText(owned.state) }));
      list.appendChild(item);
    }
  }

  if (tab === 'operators') {
    for (const o of OPERATORS) {
      const bought = run?.operatorPurchases[o.id] ?? 0;
      const price = o.price + bought;
      const item = h('div', { class: 'codex-item' });
      const head = h('div', { class: 'head' });
      head.append(makeIcon(o.icon, 'icon'), h('span', { class: 'name', text: o.name }), h('span', { class: 'base', text: `◉ ${price}` }));
      item.append(head, h('div', { class: 'cond', text: o.text }));
      if (bought > 0) item.appendChild(h('div', { class: 'ex', text: `已购买 ${bought} 次，本次价格 ${price}` }));
      list.appendChild(item);
    }
  }

  wrap.appendChild(list);
  return wrap;
}

function stateText(state: TheoremState): string {
  const bits: string[] = [];
  if (typeof state.sumBonus === 'number' && state.sumBonus > 0) bits.push(`和式倍率 +${state.sumBonus}`);
  if (typeof state.accum === 'number' && state.accum > 0) bits.push(`累积加算 +${state.accum}`);
  if (typeof state.streak === 'number' && state.streak > 0) bits.push(`连击 ${state.streak}（${String(state.lastPrimary ?? '')}）`);
  return bits.length > 0 ? `当前状态：${bits.join(' · ')}` : '当前状态：无累积';
}

// ————————————————————— 规则 —————————————————————

export function rulesBody(): HTMLElement {
  const wrap = h('div');
  wrap.append(
    h('h3', { text: '目标' }),
    h('p', { text: `共 9 卷、每卷 3 轮：命题一 → 命题二 → 悖论，合计 ${ROUND_COUNT} 轮。在每轮有限的出牌次数内达到目标分数；每卷的悖论轮有额外约束，会提前在商店里公布。达标立即结束本轮，超出目标的分数不结转。` }),
    h('h3', { text: '悖论' }),
    h('p', { text: `每卷第 3 轮是悖论轮，会施加 1–2 条明面上的规则限制（例如无额外证明、出牌上限 −1、偶数点数归零、禁止弃牌、质数牌型失效、倍率封顶、手牌上限 −2、连击断裂）。这些限制在进入该轮前的商店里就能看到，可以据此调整构筑。` }),
    h('h3', { text: '计分' }),
    h('p', {
      text: '基础点数 B = 每张牌（数字 + 1）之和。主牌型取当前基础倍率最高者；并列时按「递推 > 等比 > 积式 > 和式 > 连续 > 等差 > 同数 > 质数 > 同余 > 整除 > 奇偶 > 对子 > 单数」取先。额外证明 = 匹配牌型数 − 1（默认最多 +2），最终倍率 M = 主牌型倍率 + 额外证明 + 加算加成，再依次乘以乘算加成。得分 = floor(B × M)。' }),
    h('h3', { text: '操作' }),
    h('p', { text: '点击手牌加入序列（有顺序），再次点击移出。出牌需 1–5 张且整组形成至少一种牌型。弃牌不要求牌型、不消耗出牌次数，每轮 2 次。抽牌堆为空时不能弃牌。' }),
    h('h3', { text: '商店与定理' }),
    h('p', { text: `每轮之间进入商店：买定理（改规则、占槽位，最多 ${CONFIG.theoremSlots} 张）或买算符（改写永久牌库）。商店可出售已装备定理，返还 floor(价格/2)。刷新花费 ${CONFIG.shop.refreshCost} 金币。` }),
    h('h3', { text: '键盘' }),
    h('p', { text: 'Esc：打开/关闭菜单（暂停计时）；长按 R：重新开始一局；Tab 与 Enter：在所有按钮之间移动与确认。数字牌用鼠标/触摸点击选择，与《小丑牌》一致。' }),
    h('h3', { text: '说明' }),
    h('p', { text: '游戏内的规则改写（重新定义、循环数轴、加法重构等）是游戏机制，不代表真实数学定义。' }),
  );
  return wrap;
}

// ————————————————————— 暂停 —————————————————————

export function pauseBody(opts: {
  onOpenSettings: () => void;
  onResume: () => void;
  onRestart: () => void;
  onRules: () => void;
  onCodex: () => void;
  onTitle: () => void;
}): HTMLElement {
  const wrap = h('div');
  wrap.appendChild(h('p', { text: '计时与音乐已暂停。' }));
  const rows = h('div', { class: 'rows' });
  const btn = (label: string, fn: () => void, cls = 'btn'): HTMLButtonElement =>
    button(label, { class: cls, attrs: { type: 'button' }, on: { click: fn } });
  rows.append(
    btn('继续游戏', opts.onResume, 'btn primary'),
    btn('音频设置', opts.onOpenSettings),
    btn('重新开始', opts.onRestart, 'btn danger'),
    btn('牌型图鉴', opts.onCodex),
    btn('规则说明', opts.onRules),
    btn('返回标题', opts.onTitle, 'btn danger'),
  );
  wrap.appendChild(rows);
  return wrap;
}

/** 音频设置：两条滑杆（0–100，10 一档）+ 两个开关。所有反馈都在本面板内就地更新，不重开弹窗。 */
export function settingsBody(opts: {
  state: { sfxEnabled: boolean; musicEnabled: boolean; sfxVolume: number; musicVolume: number };
  onToggleSfx: (next: boolean) => void;
  onToggleMusic: (next: boolean) => void;
  onSfxVolume: (value: number) => void;
  onMusicVolume: (value: number) => void;
  onTestSfx: () => void;
  onClose: () => void;
}): HTMLElement {
  const wrap = h('div');

  const row = (
    label: string,
    initialEnabled: boolean,
    initialVolume: number,
    onToggle: (next: boolean) => void,
    onVolume: (v: number) => void,
    extra?: HTMLElement,
  ): HTMLElement => {
    let enabled = initialEnabled;
    const line = h('div', { class: 'audio-row' });
    const head = h('div', { class: 'audio-head' });
    head.append(h('span', { class: 'audio-label', text: label }));

    const toggle = button(enabled ? '开' : '关', {
      class: `audio-toggle${enabled ? ' on' : ''}`,
      attrs: { type: 'button', 'aria-pressed': enabled ? 'true' : 'false' },
    });
    head.append(toggle);
    if (extra) head.appendChild(extra);
    line.appendChild(head);

    const sliderWrap = h('div', { class: 'audio-slider' });
    const value = h('span', { class: 'audio-value', text: `${initialVolume}%` });
    const input = h('input', {
      class: 'slider',
      attrs: {
        type: 'range',
        min: '0',
        max: '100',
        step: '10',
        value: String(initialVolume),
        'aria-label': `${label}音量`,
        disabled: enabled ? 'false' : 'true',
      },
    });

    const ticks = h('div', { class: 'slider-ticks' });
    const tickEls: HTMLElement[] = [];
    for (let i = 0; i <= 10; i++) {
      const tick = h('span', { class: 'tick', text: i === 0 || i === 10 ? String(i * 10) : '' });
      tickEls.push(tick);
      ticks.appendChild(tick);
    }

    const paintTicks = (v: number): void => {
      tickEls.forEach((el, i) => el.classList.toggle('on', v >= i * 10));
    };
    paintTicks(initialVolume);

    const syncEnabled = (): void => {
      toggle.textContent = enabled ? '开' : '关';
      toggle.classList.toggle('on', enabled);
      toggle.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      input.disabled = !enabled;
      sliderWrap.classList.toggle('off', !enabled);
    };

    toggle.addEventListener('click', () => {
      enabled = !enabled;
      syncEnabled();
      onToggle(enabled);
    });

    input.addEventListener('input', () => {
      const v = Number(input.value);
      value.textContent = `${v}%`;
      paintTicks(v);
      onVolume(v);
    });

    // 松手时给一次试听反馈（音效行才有 onTestSfx）
    input.addEventListener('change', () => {
      if (extra) opts.onTestSfx();
    });

    sliderWrap.append(input, value, ticks);
    line.appendChild(sliderWrap);
    return line;
  };

  wrap.appendChild(h('p', { text: '音效与音乐可以分别开关、分别调节音量（每档 10%）。设置会保存在本机。' }));

  const testBtn = button('试听', {
    class: 'audio-test',
    attrs: { type: 'button' },
    on: { click: opts.onTestSfx },
  });

  wrap.appendChild(
    row('音效', opts.state.sfxEnabled, opts.state.sfxVolume, opts.onToggleSfx, opts.onSfxVolume, testBtn),
  );
  wrap.appendChild(
    row('音乐（BGM）', opts.state.musicEnabled, opts.state.musicVolume, opts.onToggleMusic, opts.onMusicVolume),
  );

  const actions = h('div', { class: 'sheet-actions' });
  actions.appendChild(button('完成', { class: 'btn primary', attrs: { type: 'button' }, on: { click: opts.onClose } }));
  wrap.appendChild(actions);
  return wrap;
}

// ————————————————————— 牌库 —————————————————————

export function deckBody(run: RunState): HTMLElement {
  const wrap = h('div');
  wrap.appendChild(
    h('p', {
      text: `永久牌库 ${run.deck.length} 张（容量 ${CONFIG.deckMin}–${CONFIG.deckMax}）。本轮抽牌堆 ${run.drawPile.length}、手牌 ${run.hand.length}、已用 ${run.spentPile.length}。`,
    }),
  );
  const grid = h('div', { class: 'deck-grid' });
  const counts = new Map<number, number>();
  for (const c of run.deck) counts.set(c.value, (counts.get(c.value) ?? 0) + 1);
  for (let v = 0; v <= 9; v++) {
    grid.appendChild(
      h('div', { class: 'deck-cell' }, h('div', { class: 'n', text: String(v) }), h('div', { class: 'c', text: `×${counts.get(v) ?? 0}` })),
    );
  }
  wrap.appendChild(grid);

  wrap.appendChild(h('h3', { text: '下一轮将使用的牌' }));
  const all = h('div', { class: 'deck-grid' });
  const sorted = [...run.deck].sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));
  for (const c of sorted) {
    all.appendChild(h('div', { class: 'deck-cell' }, h('div', { class: 'n', text: String(c.value) })));
  }
  wrap.appendChild(all);
  return wrap;
}

// ————————————————————— 算符目标选择 —————————————————————

export function operatorBody(
  run: RunState,
  offer: ShopOffer,
  initial: { cardId?: string; value?: number },
  onConfirm: (cardId: string, value?: number) => void,
  onCancel?: () => void,
): HTMLElement {
  const op = offer.refId as OperatorId;
  const def = OPERATOR_BY_ID[op];
  let cardId = initial.cardId;
  let newValue = initial.value;

  const wrap = h('div');
  const info = h('p', {
    text: `${def.name}（◉ ${offer.price}）：${def.text}`,
  });
  wrap.appendChild(info);

  const preview = h('p', { class: 'hint' });
  const confirmBtn = button('确认', { class: 'btn primary', attrs: { type: 'button', disabled: 'true' } });
  const errorLine = h('p', { class: 'hint', style: 'color:var(--error)' });

  const grid = h('div', { class: 'deck-grid' });
  const digitRow = h('div', { class: 'digit-row' });

  const refresh = (): void => {
    clear(grid);
    clear(digitRow);
    // 牌库按数字聚合成格子，每格显示数字与张数；点击后在下方列出该数字的具体牌
    const byValue = new Map<number, Card[]>();
    for (const c of run.deck) {
      const list = byValue.get(c.value) ?? [];
      list.push(c);
      byValue.set(c.value, list);
    }
    for (let v = 0; v <= 9; v++) {
      const cards = byValue.get(v) ?? [];
      const cell = h('button', {
        class: `deck-cell${cards.some((c) => c.id === cardId) ? ' picked' : ''}`,
        attrs: { type: 'button', disabled: cards.length === 0 ? 'true' : 'false' },
        on: {
          click: () => {
            const first = byValue.get(v)?.[0];
            if (first) {
              cardId = first.id;
              refresh();
            }
          },
        },
      });
      cell.append(h('div', { class: 'n', text: String(v) }), h('div', { class: 'c', text: `×${cards.length}` }));
      grid.appendChild(cell);
    }

    if (cardId) {
      const card = run.deck.find((c) => c.id === cardId);
      if (card) {
        preview.textContent = `已选：数字 ${card.value} 的一张牌（ID ${card.id}）`;
      }
    } else {
      preview.textContent = '先在上方选择要修改的数字牌。';
    }

    if (def.needsValue) {
      for (let v = 0; v <= 9; v++) {
        const disabled = !cardId || (run.deck.find((c) => c.id === cardId)?.value === v);
        digitRow.appendChild(
          h('button', {
            class: `digit-pick${newValue === v ? ' picked' : ''}`,
            text: String(v),
            attrs: { type: 'button', disabled: disabled ? 'true' : 'false' },
            on: {
              click: () => {
                newValue = v;
                refresh();
              },
            },
          }),
        );
      }
    }

    const err = !cardId
      ? '请选择一张牌'
      : operatorTargetError(op, run.deck, cardId, newValue);
    errorLine.textContent = err ?? '';
    confirmBtn.disabled = Boolean(err);
    confirmBtn.title = err ?? '';
  };

  confirmBtn.addEventListener('click', () => {
    if (cardId) onConfirm(cardId, newValue);
  });

  wrap.append(preview, grid, digitRow, errorLine);
  const actions = h('div', { class: 'sheet-actions' });
  if (onCancel) {
    actions.appendChild(
      button('取消（不扣款）', { class: 'btn ghost', attrs: { type: 'button' }, on: { click: onCancel } }),
    );
  }
  actions.appendChild(confirmBtn);
  wrap.appendChild(actions);

  refresh();
  return wrap;
}

// ————————————————————— 确认 —————————————————————

export function confirmBody(text: string, onYes: () => void, onNo: () => void): HTMLElement {
  const wrap = h('div');
  wrap.appendChild(h('p', { text }));
  const actions = h('div', { class: 'sheet-actions' });
  actions.append(
    button('取消', { class: 'btn ghost', attrs: { type: 'button' }, on: { click: onNo } }),
    button('确认', { class: 'btn primary', attrs: { type: 'button' }, on: { click: onYes } }),
  );
  wrap.appendChild(actions);
  return wrap;
}

// ————————————————————— 引导 —————————————————————

const TUTORIAL_STEPS: { title: string; body: string; demo: number[] }[] = [
  {
    title: '第一步 · 点数字',
    body: '手牌里点一张数字牌，它就会按点击顺序加入出牌序列。再点一次可以取消。这里用固定的 2、4、8 演示，不影响你的正式牌局。',
    demo: [2],
  },
  {
    title: '第二步 · 看识别',
    body: '游戏会自动识别数字之间的关系。2、4、8 同时成立等比、积式、奇偶、整除四种关系——这就是「多重证明」，匹配得越多，倍率越高。',
    demo: [2, 4, 8],
  },
  {
    title: '第三步 · 出牌',
    body: '出牌按钮上会显示本次得分。达标立刻结束本轮；第一轮目标是 240，四次出牌机会。',
    demo: [2, 4, 8],
  },
  {
    title: '第四步 · 弃牌',
    body: '弃牌不要求牌型，也不消耗出牌次数，每轮只有两次。抽牌堆空了就不能弃牌——留着换掉用不上的数字。',
    demo: [2, 4],
  },
  {
    title: '第五步 · 商店',
    body: '每轮之间进入商店：定理改写规则（最多装 5 张），算符直接改造牌库。金币有限，买什么决定了这一局能走多远。',
    demo: [4, 8],
  },
];

export function tutorialBody(step: number): HTMLElement {
  const wrap = h('div');
  const s = TUTORIAL_STEPS[Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, step))]!;
  wrap.appendChild(h('h3', { text: s.title, style: 'margin-top:0' }));
  wrap.appendChild(h('p', { text: s.body }));

  const demo = h('div', { class: 'tutorial-demo' });
  const result = evaluate(
    s.demo.map((v, i) => ({ id: `tut${i}`, value: v })),
    { theorems: [], playsLeft: 4 },
  );
  for (const v of s.demo) demo.appendChild(h('div', { class: 'tutorial-card on', text: String(v) }));
  for (let i = s.demo.length; i < 3; i++) {
    demo.appendChild(h('div', { class: 'tutorial-card', style: 'opacity:.35', text: '·' }));
  }
  wrap.appendChild(demo);

  if (result.matches.length > 0) {
    const matches = h('div', { class: 'matches', style: 'justify-content:center' });
    for (const m of result.matches) {
      matches.appendChild(h('span', { class: `match${m.id === result.primary ? ' primary' : ''}`, text: patternName(m.id) }));
    }
    wrap.appendChild(matches);
    wrap.appendChild(
      h('p', {
        text: `基础点数 ${result.basePoints} × 倍率 ${result.multiplier} = ${result.score}`,
        style: 'text-align:center;font-family:var(--font-num);color:var(--accent)',
      }),
    );
  }

  const dots = h('div', { class: 'steps' });
  TUTORIAL_STEPS.forEach((_, i) => dots.appendChild(h('span', { class: `step-dot${i === step ? ' on' : ''}` })));
  wrap.appendChild(dots);

  return wrap;
}

export function tutorialContent(step: number, onNext: () => void, onPrev: () => void, onSkip: () => void): HTMLElement {
  const wrap = tutorialBody(step);
  const actions = h('div', { class: 'sheet-actions' });
  actions.appendChild(button('跳过', { class: 'btn ghost', attrs: { type: 'button' }, on: { click: onSkip } }));
  if (step > 0) actions.appendChild(button('上一步', { class: 'btn ghost', attrs: { type: 'button' }, on: { click: onPrev } }));
  actions.appendChild(
    button(step >= TUTORIAL_STEPS.length - 1 ? '开始游戏' : '下一步', {
      class: 'btn primary',
      attrs: { type: 'button' },
      on: { click: onNext },
    }),
  );
  wrap.appendChild(actions);
  return wrap;
}

export const TUTORIAL_STEP_COUNT = TUTORIAL_STEPS.length;

// ————————————————————— 计分动画 —————————————————————

export function scoreFx(result: ScoreResult, onRow?: () => void): { el: HTMLElement; done: Promise<void>; skip: () => void } {
  const box = h('div', { class: 'box' });
  const head = h('div', { class: 'fx-row', style: 'opacity:1' });
  head.append(h('span', { text: result.valid ? '证明成立' : '无效牌型' }));
  box.appendChild(head);

  const rows: HTMLElement[] = [];
  for (const entry of result.breakdown) {
    if (entry.kind === 'total') continue;
    const row = h('div', { class: `fx-row${entry.kind === 'info' ? ' muted' : ''}` });
    row.append(
      h('span', { text: entry.label + (entry.note ? ` · ${entry.note}` : '') }),
      entry.kind === 'info' ? h('span', { text: '' }) : h('b', { text: entry.kind === 'mult' ? `×${entry.value}` : `+${entry.value}` }),
    );
    rows.push(row);
  }

  const total = h('div', { class: 'fx-total' });
  const totalValue = h('b', { text: '0' });
  total.append(h('span', { text: '本次得分' }), totalValue);
  total.style.opacity = '0';
  total.style.transition = 'opacity .22s ease';

  let counted = false;
  const countUp = (): void => {
    if (counted) return;
    counted = true;
    const from = 0;
    const to = result.score;
    const start = performance.now();
    const duration = 360;
    const tick = (now: number): void => {
      const k = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      totalValue.textContent = fmtInt(Math.round(from + (to - from) * eased));
      if (k < 1) requestAnimationFrame(tick);
      else totalValue.textContent = fmtInt(to);
    };
    requestAnimationFrame(tick);
  };

  const skipHint = h('div', { class: 'skip', text: '点击任意处跳过' });
  box.append(...rows, total, skipHint);
  const el = h('div', { class: 'score-fx' }, box);

  let finished = false;
  let resolveDone: () => void = () => undefined;
  const done = new Promise<void>((resolve) => {
    resolveDone = resolve;
  });

  let index = 0;
  const timers: number[] = [];

  const showAll = (): void => {
    for (let i = index; i < rows.length; i++) rows[i]!.style.opacity = '1';
    index = rows.length;
    total.style.opacity = '1';
    countUp();
    finish();
  };

  const finish = (): void => {
    if (finished) return;
    finished = true;
    timers.forEach((t) => window.clearTimeout(t));
    window.setTimeout(() => {
      el.remove();
      resolveDone();
    }, 420);
  };

  const step = (): void => {
    if (finished) return;
    if (index >= rows.length) {
      total.style.opacity = '1';
      countUp();
      finish();
      return;
    }
    rows[index]!.style.opacity = '1';
    onRow?.();
    index += 1;
    timers.push(window.setTimeout(step, 340));
  };

  el.addEventListener('click', showAll);
  timers.push(window.setTimeout(step, 200));

  return { el, done, skip: showAll };
}

// ————————————————————— 商店目标提示（辅助） —————————————————————

export function offerPriceLabel(offer: ShopOffer): string {
  return `◉ ${offer.price}`;
}

export function sellLabel(id: string): string {
  return `出售 +${sellPriceOf(THEOREM_BY_ID[id as keyof typeof THEOREM_BY_ID].price)}`;
}

export function roundTargetLabel(round: number): string {
  return fmtInt(targetOf(Math.min(round, ROUND_COUNT)));
}

export function timeLabel(ms: number): string {
  return fmtTime(ms);
}

export const ALL_THEOREM_DEFS = THEOREMS;
