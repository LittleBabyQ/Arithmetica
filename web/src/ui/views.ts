import { BOSSES, MODIFIER_TEXT, bossForRound } from '../data/bosses';
import { CONFIG, ROUND_COUNT, roundLabel, roundReward, targetOf } from '../data/config';
import { OPERATORS, OPERATOR_BY_ID } from '../data/operators';
import { THEOREMS, THEOREM_BY_ID } from '../data/theorems';
import { deckDistribution } from '../core/deck';
import { currentTarget } from '../core/run';
import type { ShopOffer } from '../core/types';
import { makeIcon } from './asset';
import { button, fmtInt, fmtTime, h } from './dom';
import {
  actionBlock,
  counters,
  handBlock,
  previewBlock,
  scoreBlock,
  theoremBar,
} from './parts';
import type { AppApi } from './types';

function panel(...children: (Node | string | null)[]): HTMLElement {
  const el = h('div', { class: 'panel' });
  for (const c of children) if (c) el.appendChild(c instanceof Node ? c : document.createTextNode(c));
  return el;
}

// ————————————————————— 标题 —————————————————————

export interface TitleInfo {
  readonly hasSave: boolean;
  readonly savedRound: number | null;
  readonly savedRoundCount: number;
}

export function titleView(api: AppApi, info: TitleInfo): HTMLElement {
  const screen = h('div', { class: 'title-screen' });

  // 实时漩涡（Canvas，纯程序绘制）
  const canvas = h('canvas', { class: 'title-canvas', attrs: { 'aria-hidden': 'true' } });
  screen.appendChild(canvas);

  const art = h('div', { class: 'title-art' });
  const plate = h('div', { class: 'title-plate' });
  const logo = h('div', { class: 'title-logo' });
  logo.appendChild(h('h1', { class: 'fallback', text: '数术' }));
  plate.appendChild(logo);
  plate.appendChild(h('div', { class: 'title-sub', text: 'Arithmetica' }));
  plate.appendChild(
    h('p', {
      class: 'title-tag',
      text: '从数字之间的关系里找出证明。同一组数字可以同时成立多个定理——那就是多重证明。',
    }),
  );
  art.appendChild(plate);
  screen.appendChild(art);

  const actions = h('div', { class: 'title-actions' });
  if (info.hasSave && info.savedRound !== null) {
    actions.appendChild(
      button(`继续 · ${roundLabel(info.savedRound)}`, { class: 'btn primary', on: { click: () => api.continueRun() } }),
    );
  }
  actions.appendChild(
    button(info.hasSave ? '开始新局' : '开始游戏', {
      class: info.hasSave ? 'btn' : 'btn primary',
      on: { click: () => api.newRun() },
    }),
  );
  actions.appendChild(button('牌型图鉴', { class: 'btn ghost', on: { click: () => api.openCodex() } }));
  actions.appendChild(button('规则', { class: 'btn ghost', on: { click: () => api.openRules() } }));
  screen.appendChild(actions);

  return screen;
}

// ————————————————————— 对局 —————————————————————

export function gameView(api: AppApi): HTMLElement {
  const run = api.run!;
  const wrap = h('div', { class: 'board' });
  wrap.appendChild(theoremBar(run, () => api.openCodex('theorems')));

  const boss = bossForRound(run.round);
  if (boss) {
    const banner = h('div', { class: 'boss-banner' });
    banner.appendChild(h('div', { class: 'boss-tag', text: '悖论' }));
    banner.appendChild(h('div', { class: 'boss-name', text: boss.name }));
    banner.appendChild(h('div', { class: 'boss-concept', text: boss.concept }));
    const list = h('div', { class: 'boss-rules' });
    for (const m of boss.modifiers) list.appendChild(h('span', { class: 'chip boss-chip', text: MODIFIER_TEXT[m] }));
    banner.appendChild(list);
    wrap.appendChild(banner);
  }

  wrap.appendChild(panel(scoreBlock(run), counters(run)));
  const previewPanel = panel(previewBlock(api));
  previewPanel.dataset.slot = 'preview';
  wrap.appendChild(previewPanel);
  wrap.appendChild(handBlock(api));
  wrap.appendChild(actionBlock(api));
  return wrap;
}

// ————————————————————— 商店 —————————————————————

function offerCard(api: AppApi, offer: ShopOffer, index = 0): HTMLElement {
  const run = api.run!;
  const isTheorem = offer.kind === 'theorem';
  const def = isTheorem ? THEOREM_BY_ID[offer.refId as keyof typeof THEOREM_BY_ID] : OPERATOR_BY_ID[offer.refId as keyof typeof OPERATOR_BY_ID];
  const text = isTheorem ? THEOREM_BY_ID[offer.refId as keyof typeof THEOREM_BY_ID].text : OPERATOR_BY_ID[offer.refId as keyof typeof OPERATOR_BY_ID].text;
  const card = h('div', { class: `offer${offer.sold ? ' sold' : ''}` });
  card.style.setProperty('--i', String(index));

  const head = h('div', { class: 'head' });
  head.append(makeIcon(def.icon, 'icon'), h('span', { class: 'name', text: def.name }), h('span', { class: 'price', text: `◉ ${offer.price}` }));
  card.appendChild(head);
  card.appendChild(h('p', { class: 'text', text }));

  const foot = h('div', { class: 'foot' });
  const bought = run.operatorPurchases[offer.refId] ?? 0;
  if (!isTheorem && bought > 0) foot.appendChild(h('span', { class: 'tag', text: `已购 ${bought} 次` }));
  if (offer.sold) {
    foot.appendChild(h('span', { class: 'tag', text: '已售出' }));
  } else {
    const affordable = run.gold >= offer.price;
    const btn = button(isTheorem ? '购买' : '购买并改造牌库', {
      class: 'btn' + (affordable ? ' primary' : ''),
      attrs: { type: 'button', disabled: affordable ? 'false' : 'true' },
      on: {
        click: () => {
          if (isTheorem) api.buyTheorem(offer.id);
          else api.pickOperator(offer.id, offer.refId as never);
        },
      },
    });
    btn.style.minHeight = '36px';
    btn.style.padding = '6px 12px';
    btn.style.fontSize = '12.5px';
    foot.appendChild(btn);
  }
  card.appendChild(foot);

  return card;
}

export function shopView(api: AppApi): HTMLElement {
  const run = api.run!;
  const wrap = h('div', { class: 'board' });

  const head = h('div', { class: 'shop-head' });
  head.append(
    h('div', { class: 'shop-title', text: `${roundLabel(run.round)} 结束` }),
    h('div', { class: 'meta' },
      h('span', { class: 'chip' }, '金币 ', h('b', { text: fmtInt(run.gold) })),
      h('span', { class: 'chip' }, '下一轮 ', h('b', { text: fmtInt(targetOf(Math.min(run.round + 1, ROUND_COUNT))) })),
    ),
  );
  wrap.appendChild(panel(head, h('p', { class: 'hint', text: '商店是回合之间的独立节点：购买立即生效，本轮不能返回。定理槽位 5 个，算符会改写永久牌库。' })));

  // 下一轮预告：命名 + 悖论约束（若是悖论轮）
  const nextNo = run.round + 1;
  if (nextNo <= ROUND_COUNT) {
    const preview = h('div', { class: 'next-preview' });
    const nb = bossForRound(nextNo);
    preview.appendChild(h('div', { class: 'next-label', text: `下一轮：${roundLabel(nextNo)}` }));
    if (nb) {
      preview.appendChild(h('div', { class: 'next-boss', text: `悖论 · ${nb.name} —— ${nb.concept}` }));
      const list = h('div', { class: 'boss-rules' });
      for (const m of nb.modifiers) list.appendChild(h('span', { class: 'chip boss-chip', text: MODIFIER_TEXT[m] }));
      preview.appendChild(list);
    } else {
      preview.appendChild(h('div', { class: 'hint', text: '常规命题轮：没有额外限制。' }));
    }
    wrap.appendChild(panel(preview));
  }

  // 已装备定理 + 出售
  const ownedPanel = panel(h('h3', { text: `已装备定理（${run.theorems.length}/${CONFIG.theoremSlots}）`, style: 'margin:6px 0 4px;font-size:13px;color:var(--accent);letter-spacing:.08em' }));
  const ownedWrap = h('div', { class: 'matches' });
  if (run.theorems.length === 0) {
    ownedWrap.appendChild(h('span', { class: 'hint', text: '还没有定理，先买一张改变规则吧' }));
  }
  for (const thm of run.theorems) {
    const def = THEOREM_BY_ID[thm.id];
    const b = button(`${def.name} · 出售 +${Math.max(1, Math.floor(def.price / 2))}`, {
      class: 'tbtn',
      attrs: { type: 'button' },
      on: { click: () => api.sellTheorem(thm.id) },
    });
    b.style.marginRight = '6px';
    ownedWrap.appendChild(b);
  }
  ownedPanel.appendChild(ownedWrap);
  wrap.appendChild(ownedPanel);

  // 商品
  const offers = h('div', { class: 'offers' });
  run.shopOffers.forEach((offer, index) => offers.appendChild(offerCard(api, offer, index)));
  wrap.appendChild(panel(offers));

  const actions = h('div', { class: 'actions' });
  const canRefresh = run.gold >= CONFIG.shop.refreshCost;
  actions.append(
    button(`刷新商店 −${CONFIG.shop.refreshCost}`, {
      class: 'btn ghost',
      attrs: { type: 'button', disabled: canRefresh ? 'false' : 'true' },
      on: { click: () => api.refreshShop() },
    }),
    button('下一轮', { class: 'btn primary', attrs: { type: 'button' }, on: { click: () => api.nextRound() } }),
  );
  wrap.appendChild(actions);

  wrap.appendChild(
    h('p', {
      class: 'hint',
      text: `牌库 ${run.deck.length} 张 · 剩余出牌奖励按剩余次数结算 · 不买东西也可以直接进入下一轮`,
    }),
  );

  return wrap;
}

// ————————————————————— 轮次结算 —————————————————————

export function roundClearView(api: AppApi): HTMLElement {
  const run = api.run!;
  const reward = roundReward(run.playsLeft);
  const screen = h('div', { class: 'end-screen' });
  const card = h('div', { class: 'end-card' });
  card.append(
    h('div', { class: 'verdict', text: roundLabel(run.round) }),
    h('h1', { text: '达标' }),
    h('p', { text: `本轮目标 ${fmtInt(currentTarget(run))}，实际得分 ${fmtInt(run.score)}。` }),
  );

  const stats = h('div', { class: 'end-stats' });
  const items: [string, string][] = [
    ['本轮得分', fmtInt(run.score)],
    ['剩余出牌', `${run.playsLeft}`],
    ['本轮奖励', `◉ ${reward}`],
    ['当前金币', `◉ ${run.gold}`],
  ];
  for (const [k, v] of items) {
    stats.appendChild(h('div', { class: 'stat' }, h('div', { class: 'k', text: k }), h('div', { class: 'v', text: v })));
  }
  card.appendChild(stats);

  const actions = h('div', { class: 'actions' });
  actions.appendChild(button('前往商店', { class: 'btn primary', attrs: { type: 'button' }, on: { click: () => api.enterShop() } }));
  actions.appendChild(button('查看牌型图鉴', { class: 'btn ghost', attrs: { type: 'button' }, on: { click: () => api.openCodex() } }));
  card.appendChild(actions);

  screen.appendChild(card);
  return screen;
}

// ————————————————————— 结算（胜利/失败） —————————————————————

export function endView(api: AppApi, victory: boolean): HTMLElement {
  const run = api.run!;
  const screen = h('div', { class: 'end-screen' });
  const card = h('div', { class: 'end-card' });
  card.append(
    h('div', { class: 'verdict', text: victory ? 'All Nine Volumes' : roundLabel(run.round) }),
    h('h1', { text: victory ? '九卷证明完成' : '未能完成证明' }),
    h('p', { text: victory ? '九个悖论全部通过。数字之间的关系被完整证明。' : `本轮未达标：${run.playsLeft <= 0 ? '出牌次数耗尽' : '没有可用牌张'}。` }),
  );

  const stats = h('div', { class: 'end-stats' });
  const items: [string, string][] = [
    ['到达位置', roundLabel(run.round)],
    ['进度', `${run.round} / ${ROUND_COUNT} 轮`],
    ['总得分', fmtInt(run.lifetimeScore)],
    ['本轮得分', fmtInt(run.score)],
    ['最高单次', fmtInt(run.bestHandScore)],
    ['金币', `◉ ${run.gold}`],
    ['用时', fmtTime(run.elapsedMs)],
  ];
  for (const [k, v] of items) {
    stats.appendChild(h('div', { class: 'stat' }, h('div', { class: 'k', text: k }), h('div', { class: 'v', text: v })));
  }
  card.appendChild(stats);

  const dist = deckDistribution(run.deck);
  card.appendChild(h('h3', { text: '最终牌库分布', style: 'text-align:left' }));
  const distRow = h('div', { class: 'deck-grid' });
  dist.forEach((count, digit) => {
    distRow.appendChild(h('div', { class: 'deck-cell' }, h('div', { class: 'n', text: String(digit) }), h('div', { class: 'c', text: `×${count}` })));
  });
  card.appendChild(distRow);

  if (run.theorems.length > 0) {
    card.appendChild(h('h3', { text: '定理', style: 'text-align:left' }));
    card.appendChild(
      h('p', {
        text: run.theorems.map((t) => THEOREM_BY_ID[t.id].name).join(' · '),
        style: 'text-align:left',
      }),
    );
  }

  const actions = h('div', { class: 'actions' });
  actions.append(
    button('再来一局', { class: 'btn primary', attrs: { type: 'button' }, on: { click: () => api.restart() } }),
    button('返回标题', { class: 'btn ghost', attrs: { type: 'button' }, on: { click: () => api.toTitle() } }),
  );
  card.appendChild(actions);

  screen.appendChild(card);
  return screen;
}

export const ALL_OPERATORS = OPERATORS;
export const ALL_THEOREMS = THEOREMS;
