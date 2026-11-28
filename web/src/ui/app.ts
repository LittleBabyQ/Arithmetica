import { CONFIG, ROUND_COUNT, roundLabel } from '../data/config';
import { bossForRound } from '../data/bosses';
import * as engine from '../core/run';
import type { RunState } from '../core/run';
import { browserStorage, clearRun, loadRun, saveRun, type StorageLike } from '../core/save';
import { sound } from '../audio/sound';
import { applyImageAssets } from './asset';
import { clear, fmtTime, h } from './dom';
import { actionBlock, previewBlock, topBar } from './parts';
import { endView, gameView, roundClearView, shopView, titleView } from './views';
import type { TitleInfo } from './views';
import { mountTitleFx, type TitleFxHandle } from './title-fx';
import {
  TUTORIAL_STEP_COUNT,
  breakdownBody,
  codexBody,
  confirmBody,
  deckBody,
  operatorBody,
  overlay,
  pauseBody,
  settingsBody,
  rulesBody,
  scoreFx,
  sheet,
  tutorialContent,
} from './overlays';
import type { AppApi, CodexTab } from './types';
import type { CardId, OperatorId, ScoreResult, ShopOffer, TheoremId } from '../core/types';

type ModalKind = 'pause' | 'codex' | 'rules' | 'deck' | 'operator' | 'confirm' | 'tutorial' | 'settings' | null;

interface Settings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  /** 0–100，10 一档 */
  sfxVolume: number;
  musicVolume: number;
  tutorialSeen: boolean;
}

const SETTINGS_KEY = 'arithmetica.settings.v1';

export class App implements AppApi {
  run: RunState | null = null;
  busy = false;

  private root: HTMLElement;
  private storage: StorageLike | null = browserStorage();
  private modalEl: HTMLElement | null = null;
  private modalKind: ModalKind = null;
  private codexTab: CodexTab = 'patterns';
  private operatorCtx: { offer: ShopOffer; op: OperatorId } | null = null;
  private tutorialStep = 0;
  private settings: Settings = {
    sfxEnabled: true,
    musicEnabled: true,
    sfxVolume: 70,
    musicVolume: 35,
    tutorialSeen: false,
  };
  private toastEl: HTMLElement | null = null;
  private toastTimer = 0;
  private titleFx: TitleFxHandle | null = null;
  private clockTimer = 0;
  private playTick = 0;
  private holdR = 0;
  private disposed = false;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  // ————————————— 启动 —————————————

  mount(): void {
    applyImageAssets();
    this.loadSettings();
    this.applyAudioSettings();

    // 打开网页时一律停在标题页：存档保留但不自动进入对局，
    // 计时也不会走（this.run 为空 → 时钟不累加），由玩家点「继续」再恢复。
    if (this.storage) {
      const loaded = loadRun(this.storage);
      if (loaded.status === 'incompatible') {
        this.toast('存档版本不兼容，请重新开始', 'error');
        clearRun(this.storage);
      } else if (loaded.status === 'corrupt') {
        clearRun(this.storage);
        this.toast('存档损坏，已清除', 'error');
      }
    }

    this.bindKeyboard();
    this.bindVisibility();
    this.startClock();
    this.render();

    if (!this.settings.tutorialSeen && !this.savedSummary().hasSave) {
      this.tutorialStep = 0;
      this.openTutorial();
    }
  }

  dispose(): void {
    this.disposed = true;
    window.clearInterval(this.clockTimer);
    this.titleFx?.destroy();
    this.titleFx = null;
  }

  // ————————————— 设置 —————————————

  private loadSettings(): void {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<Settings> & { soundOn?: boolean };
      const legacyOff = parsed.soundOn === false;
      this.settings = {
        sfxEnabled: parsed.sfxEnabled ?? !legacyOff,
        musicEnabled: parsed.musicEnabled ?? !legacyOff,
        sfxVolume: typeof parsed.sfxVolume === 'number' ? parsed.sfxVolume : 70,
        musicVolume: typeof parsed.musicVolume === 'number' ? parsed.musicVolume : 35,
        tutorialSeen: parsed.tutorialSeen === true,
      };
    } catch {
      /* 忽略：设置读取失败用默认值 */
    }
  }

  /** 把设置同步给音频管理器 */
  private applyAudioSettings(): void {
    sound.setSfxEnabled(this.settings.sfxEnabled);
    sound.setMusicEnabled(this.settings.musicEnabled);
    sound.setSfxVolume(this.settings.sfxVolume);
    sound.setMusicVolume(this.settings.musicVolume);
  }

  /** 按当前界面切换 BGM */
  private syncMusic(): void {
    if (!this.run || this.modalEl || document.hidden) {
      sound.syncMusic(null);
      return;
    }
    if (this.run.phase === 'PLAYING') {
      sound.syncMusic(bossForRound(this.run.round) ? 'bgm.boss' : 'bgm.main');
      return;
    }
    if (this.run.phase === 'SHOP') {
      sound.syncMusic('bgm.shop');
      return;
    }
    sound.syncMusic(null);
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      /* 忽略 */
    }
  }

  // ————————————— 状态与持久化 —————————————

  private persist(): void {
    if (this.run && this.storage) saveRun(this.run, this.storage);
  }

  private setRun(next: RunState): void {
    this.run = next;
    this.persist();
    this.render();
  }

  private apply(result: engine.ActionResult, onOk?: () => void): boolean {
    if (!result.ok) {
      this.toast(result.error, 'error');
      return false;
    }
    this.setRun(result.state);
    onOk?.();
    return true;
  }

  private savedSummary(): { hasSave: boolean; round: number | null; phase: string | null } {
    if (!this.storage) return { hasSave: false, round: null, phase: null };
    const loaded = loadRun(this.storage);
    if (loaded.status !== 'ok') return { hasSave: false, round: null, phase: null };
    return { hasSave: true, round: loaded.state.round, phase: loaded.state.phase };
  }

  private savedInfo(): TitleInfo {
    const s = this.savedSummary();
    return { hasSave: s.hasSave, savedRound: s.round, savedRoundCount: ROUND_COUNT };
  }

  // ————————————— 渲染 —————————————

  render(): void {
    if (this.disposed) return;
    this.titleFx?.destroy();
    this.titleFx = null;
    clear(this.root);

    const app = h('div', { class: 'app' });
    app.appendChild(topBar(this));

    if (!this.run) {
      app.appendChild(titleView(this, this.savedInfo()));
    } else {
      switch (this.run.phase) {
        case 'PLAYING':
          app.appendChild(gameView(this));
          break;
        case 'ROUND_CLEAR':
          app.appendChild(roundClearView(this));
          break;
        case 'SHOP':
          app.appendChild(shopView(this));
          break;
        case 'VICTORY':
          app.appendChild(endView(this, true));
          break;
        case 'DEFEAT':
          app.appendChild(endView(this, false));
          break;
        default:
          app.appendChild(titleView(this, this.savedInfo()));
      }
    }

    this.root.appendChild(app);
    if (this.modalEl) this.root.appendChild(this.modalEl);
    if (this.toastEl) this.root.appendChild(this.toastEl);
    this.updateClock();
    this.syncMusic();

    // 标题页的实时漩涡
    if (!this.run) {
      const canvas = this.root.querySelector<HTMLCanvasElement>('.title-canvas');
      if (canvas) this.titleFx = mountTitleFx(canvas);
    }
  }

  private updateClock(): void {
    const node = this.root.querySelector<HTMLElement>('[data-clock]');
    if (!node) return;
    const run = this.run;
    node.textContent = run ? fmtTime(run.elapsedMs) : '00:00';
  }

  private startClock(): void {
    window.clearInterval(this.clockTimer);
    this.clockTimer = window.setInterval(() => {
      if (this.disposed || !this.run) return;
      if (this.modalEl || document.hidden) {
        this.updateClock();
        return;
      }
      if (this.run.phase !== 'PLAYING' && this.run.phase !== 'SHOP') return;
      this.run = engine.addPlaytime(this.run, 1000);
      this.updateClock();
      this.playTick += 1;
      if (this.playTick % 5 === 0) this.persist();
    }, 1000);
  }

  // ————————————— 提示 —————————————

  toast(text: string, kind: 'info' | 'error' = 'info'): void {
    if (this.toastEl) this.toastEl.remove();
    const el = h('div', { class: `toast${kind === 'error' ? ' error' : ''}`, text, attrs: { role: 'status' } });
    this.toastEl = el;
    this.root.appendChild(el);
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      el.remove();
      this.toastEl = null;
    }, 2600);
  }

  // ————————————— AppApi：行动 —————————————

  select(cardId: CardId): void {
    if (!this.run || this.busy) return;
    const wasSelected = this.run.selectedIds.includes(cardId);
    const res = engine.toggleSelect(this.run, cardId);
    if (!res.ok) {
      this.toast(res.error, 'error');
      return;
    }
    // 局部更新：不重建整页，选择手感更稳
    this.run = res.state;
    this.persist();
    this.patchSelection();
    sound.play(wasSelected ? 'sfx.deselect' : 'sfx.select');
  }

  clearSelection(): void {
    if (!this.run || this.run.selectedIds.length === 0) return;
    this.run = engine.clearSelection(this.run);
    this.persist();
    this.patchSelection();
  }

  /** 只更新手牌的选中态、顺序徽章、预览与操作按钮（不触发入场动画） */
  private patchSelection(): void {
    const run = this.run;
    if (!run) return;

    const hand = this.root.querySelector<HTMLElement>('.hand');
    if (hand) {
      for (const el of Array.from(hand.querySelectorAll<HTMLElement>('.card'))) {
        const id = el.dataset.card ?? '';
        const index = run.selectedIds.indexOf(id);
        const active = index >= 0;
        el.classList.toggle('selected', active);
        el.setAttribute('aria-pressed', active ? 'true' : 'false');
        if (active) {
          const value = el.dataset.value ?? '';
          el.setAttribute('aria-label', `数字 ${value}，第 ${index + 1} 张`);
          const badge = el.querySelector<HTMLElement>('.order');
          if (badge) badge.textContent = String(index + 1);
          else el.appendChild(h('span', { class: 'order', text: String(index + 1) }));
        } else {
          const value = el.dataset.value ?? '';
          el.setAttribute('aria-label', `数字 ${value}`);
          el.querySelector('.order')?.remove();
        }
      }
    }

    const previewSlot = this.root.querySelector<HTMLElement>('[data-slot="preview"]');
    if (previewSlot) {
      clear(previewSlot);
      previewSlot.appendChild(previewBlock(this));
    }

    const actionsSlot = this.root.querySelector<HTMLElement>('[data-slot="actions"]');
    if (actionsSlot) actionsSlot.replaceWith(actionBlock(this));
  }

  play(): void {
    if (!this.run || this.busy) return;
    const preview = engine.previewSelection(this.run);
    const res = engine.playSelected(this.run);
    if (!res.ok) {
      this.toast(res.error, 'error');
      this.shake();
      return;
    }

    // 先把选中的牌"打出去"，再结算，手感更接近《小丑牌》
    this.busy = true;
    this.root.classList.add('is-busy');
    const flying = Array.from(this.root.querySelectorAll<HTMLElement>('.hand .card.selected'));
    flying.forEach((node, i) => {
      node.style.setProperty('--fly-delay', `${i * 30}ms`);
      node.style.setProperty('--fly-x', `${(Math.random() - 0.5) * 40}px`);
      node.classList.add('card--playing');
    });
    sound.play('sfx.play');

    window.setTimeout(() => {
      if (this.disposed) return;
      this.setRun(res.state);
      void this.animateScore(preview);
    }, 200);
  }

  /** 非法操作时轻轻震一下，比纯文字提示更有反馈 */
  private shake(): void {
    this.root.classList.remove('shake');
    void this.root.offsetWidth;
    this.root.classList.add('shake');
    window.setTimeout(() => this.root.classList.remove('shake'), 380);
    sound.play('sfx.deselect');
  }

  private async animateScore(result: ScoreResult): Promise<void> {
    const fx = scoreFx(result, () => sound.play('sfx.count'));
    this.root.appendChild(fx.el);
    await fx.done;
    this.busy = false;
    this.root.classList.remove('is-busy');
    const phase = this.run?.phase;
    if (phase === 'ROUND_CLEAR' || phase === 'VICTORY') {
      sound.play('sfx.clear');
      this.flash();
    }
    if (phase === 'DEFEAT') sound.play('sfx.fail');
    this.render();
  }

  private flash(): void {
    const el = h('div', { class: 'screen-flash' });
    this.root.appendChild(el);
    window.setTimeout(() => el.remove(), 520);
  }

  discard(): void {
    if (!this.run || this.busy) return;
    const res = engine.discardSelected(this.run);
    if (!res.ok) {
      this.toast(res.error, 'error');
      return;
    }
    this.setRun(res.state);
    sound.play('sfx.discard');
  }

  enterShop(): void {
    if (!this.run) return;
    if (this.apply(engine.enterShop(this.run))) sound.play('sfx.shop');
  }

  nextRound(): void {
    if (!this.run) return;
    this.apply(engine.nextRound(this.run));
  }

  buyTheorem(offerId: string): void {
    if (!this.run) return;
    if (this.apply(engine.buyTheorem(this.run, offerId))) sound.play('sfx.coin');
  }

  sellTheorem(id: TheoremId): void {
    if (!this.run) return;
    if (this.apply(engine.sellTheorem(this.run, id))) {
      sound.play('sfx.coin');
      this.toast('已出售定理，成长状态一并清空');
    }
  }

  refreshShop(): void {
    if (!this.run) return;
    if (this.apply(engine.refreshShop(this.run))) sound.play('sfx.shop');
  }

  pickOperator(offerId: string, op: OperatorId): void {
    if (!this.run) return;
    const offer = this.run.shopOffers.find((o) => o.id === offerId);
    if (!offer) return;
    this.operatorCtx = { offer, op };
    this.openOperator();
  }

  private openOperator(): void {
    const run = this.run;
    const ctx = this.operatorCtx;
    if (!run || !ctx) return;
    const def = ctx.offer;
    const { root, body: slot } = sheet('算符 · 改造牌库', {
      onClose: () => {
        this.operatorCtx = null;
        this.closeModal();
      },
    });
    slot.appendChild(
      h('p', { class: 'hint', text: `确认后扣款 ${def.price} 金币；取消不扣款。` }),
    );
    slot.appendChild(
      operatorBody(
        run,
        def,
        {},
        (cardId, value) => {
          if (!this.run || !this.operatorCtx) return;
          const res = engine.buyOperator(this.run, this.operatorCtx.offer.id, cardId, value);
          if (!res.ok) {
            this.toast(res.error, 'error');
            return;
          }
          this.operatorCtx = null;
          this.closeModal(false);
          this.setRun(res.state);
          sound.play('sfx.coin');
          this.toast('牌库已改造');
        },
        () => {
          this.operatorCtx = null;
          this.closeModal();
        },
      ),
    );
    this.showSheet(root, 'operator');
  }

  // ————————————— AppApi：导航 —————————————

  openCodex(tab: CodexTab = this.codexTab): void {
    this.codexTab = tab;
    const { root, body } = sheet('牌型图鉴', { wide: true, onClose: () => this.closeModal() });
    const rerender = (): void => {
      clear(body);
      body.appendChild(
        codexBody(this.run, this.codexTab, (t) => {
          this.codexTab = t;
          rerender();
        }),
      );
    };
    rerender();
    this.showSheet(root, 'codex');
  }

  openRules(): void {
    const { root, body } = sheet('规则说明', { wide: true, onClose: () => this.closeModal() });
    body.appendChild(rulesBody());
    const actions = h('div', { class: 'sheet-actions' });
    actions.appendChild(
      h('button', { class: 'btn', text: '知道了', attrs: { type: 'button' }, on: { click: () => this.closeModal() } }),
    );
    body.appendChild(actions);
    this.showSheet(root, 'rules');
  }

  openPause(): void {
    const { root, body } = sheet('菜单', { onClose: () => this.closeModal() });
    body.appendChild(
      pauseBody({
        onOpenSettings: () => {
          this.closeModal(false);
          this.openSettings();
        },
        onResume: () => this.closeModal(),
        onRestart: () => {
          this.closeModal(false);
          this.confirmRestart();
        },
        onRules: () => {
          this.closeModal(false);
          this.openRules();
        },
        onCodex: () => {
          this.closeModal(false);
          this.openCodex();
        },
        onTitle: () => {
          this.closeModal(false);
          this.confirmTitle();
        },
      }),
    );
    this.showSheet(root, 'pause');
  }

  openDeck(): void {
    if (!this.run) return;
    const { root, body } = sheet('牌库', { wide: true, onClose: () => this.closeModal() });
    body.appendChild(deckBody(this.run));
    this.showSheet(root, 'deck');
  }

  openBreakdown(): void {
    if (!this.run) return;
    const { root, body } = sheet('上一手计分明细', { onClose: () => this.closeModal() });
    body.appendChild(breakdownBody(this.run.lastResult));
    this.showSheet(root, 'deck');
  }

  newRun(): void {
    const saved = this.savedSummary();
    const inProgress =
      saved.hasSave && (saved.phase === 'PLAYING' || saved.phase === 'ROUND_CLEAR' || saved.phase === 'SHOP');
    if (inProgress) {
      const { root, body } = sheet('确认', { onClose: () => this.closeModal() });
      body.appendChild(
        confirmBody(
          `开始新局会覆盖上次的进度（第 ${saved.round ?? 1} 轮），确定吗？`,
          () => {
            this.closeModal(false);
            this.startNewRun();
          },
          () => this.closeModal(),
        ),
      );
      this.showSheet(root, 'confirm');
      return;
    }
    this.startNewRun();
  }

  private startNewRun(): void {
    this.run = engine.createRun();
    this.persist();
    this.settings.tutorialSeen = true;
    this.saveSettings();
    this.render();
    sound.play('sfx.shop');
  }

  continueRun(): void {
    if (!this.storage) {
      this.toast('当前浏览器不支持本地存储，无法继续', 'error');
      return;
    }
    const loaded = loadRun(this.storage);
    if (loaded.status === 'ok') {
      this.run = loaded.state;
      this.render();
      this.toast(`已恢复上次进度（${roundLabel(loaded.state.round)}）`);
      return;
    }
    if (loaded.status === 'incompatible') {
      this.toast('存档版本不兼容，请重新开始', 'error');
      return;
    }
    if (loaded.status === 'corrupt') {
      this.toast('存档损坏，已清除', 'error');
      return;
    }
    this.toast('没有可继续的存档', 'error');
  }

  toTitle(): void {
    this.run = null;
    this.render();
  }

  restart(): void {
    this.confirmRestart();
  }

  toggleSound(): void {
    this.settings.sfxEnabled = !this.settings.sfxEnabled;
    this.settings.musicEnabled = this.settings.sfxEnabled;
    this.saveSettings();
    this.applyAudioSettings();
    this.syncMusic();
    this.toast(this.settings.sfxEnabled ? '声音已开启' : '声音已关闭');
  }

  soundEnabled(): boolean {
    return this.settings.sfxEnabled || this.settings.musicEnabled;
  }

  toggleSfx(next = !this.settings.sfxEnabled): void {
    this.settings.sfxEnabled = next;
    this.saveSettings();
    this.applyAudioSettings();
    if (this.settings.sfxEnabled) sound.play('sfx.select');
  }

  toggleMusic(next = !this.settings.musicEnabled): void {
    this.settings.musicEnabled = next;
    this.saveSettings();
    this.applyAudioSettings();
    if (!next) {
      sound.stopMusic();
      return;
    }
    // 设置面板里打开音乐时，立刻放一段主 BGM 让玩家听到效果
    if (this.modalEl) sound.startMusic('bgm.main');
    else this.syncMusic();
  }

  setSfxVolume(value: number): void {
    this.settings.sfxVolume = Math.max(0, Math.min(100, Math.round(value / 10) * 10));
    this.saveSettings();
    this.applyAudioSettings();
  }

  setMusicVolume(value: number): void {
    this.settings.musicVolume = Math.max(0, Math.min(100, Math.round(value / 10) * 10));
    this.saveSettings();
    this.applyAudioSettings();
    // 在设置面板里调音量时直接听到变化（不重开面板、不重绘）
    if (this.modalEl && this.settings.musicEnabled && this.settings.musicVolume > 0) {
      sound.startMusic('bgm.main');
    }
  }

  audioState(): { sfxEnabled: boolean; musicEnabled: boolean; sfxVolume: number; musicVolume: number } {
    return {
      sfxEnabled: this.settings.sfxEnabled,
      musicEnabled: this.settings.musicEnabled,
      sfxVolume: this.settings.sfxVolume,
      musicVolume: this.settings.musicVolume,
    };
  }

  openSettings(): void {
    const { root, body } = sheet('音频设置', { onClose: () => this.closeModal() });
    body.appendChild(
      settingsBody({
        state: this.audioState(),
        onToggleSfx: (next) => this.toggleSfx(next),
        onToggleMusic: (next) => this.toggleMusic(next),
        onSfxVolume: (v) => this.setSfxVolume(v),
        onMusicVolume: (v) => this.setMusicVolume(v),
        onTestSfx: () => sound.play('sfx.play'),
        onClose: () => this.closeModal(),
      }),
    );
    this.showSheet(root, 'settings');
  }

  // ————————————— 弹窗与确认 —————————————

  private showSheet(root: HTMLElement, kind: ModalKind): void {
    this.modalEl = overlay(root);
    this.modalKind = kind;
    this.render();
  }

  closeModal(rerender = true): void {
    this.modalEl = null;
    this.modalKind = null;
    if (rerender) this.render();
  }

  private confirmRestart(): void {
    const { root, body } = sheet('确认', { onClose: () => this.closeModal() });
    body.appendChild(
      confirmBody(
        '重新开始会清空当前这一局（金币、定理、牌库都会重置），确定吗？',
        () => {
          this.closeModal(false);
          this.startNewRun();
        },
        () => this.closeModal(),
      ),
    );
    this.showSheet(root, 'confirm');
  }

  private confirmTitle(): void {
    const { root, body } = sheet('确认', { onClose: () => this.closeModal() });
    body.appendChild(
      confirmBody(
        '返回标题会保留当前存档，可以从标题页继续这一局。',
        () => {
          this.closeModal(false);
          this.toTitle();
        },
        () => this.closeModal(),
      ),
    );
    this.showSheet(root, 'confirm');
  }

  private openTutorial(): void {
    const { root, body } = sheet('新手指引', {
      onClose: () => {
        this.settings.tutorialSeen = true;
        this.saveSettings();
        this.closeModal();
      },
    });
    clear(body);
    body.appendChild(
      tutorialContent(
        this.tutorialStep,
        () => {
          if (this.tutorialStep >= TUTORIAL_STEP_COUNT - 1) {
            this.settings.tutorialSeen = true;
            this.saveSettings();
            this.closeModal();
          } else {
            this.tutorialStep += 1;
            this.openTutorial();
          }
        },
        () => {
          this.tutorialStep = Math.max(0, this.tutorialStep - 1);
          this.openTutorial();
        },
        () => {
          this.settings.tutorialSeen = true;
          this.saveSettings();
          this.closeModal();
        },
      ),
    );
    this.showSheet(root, 'tutorial');
  }

  // ————————————— 键盘 —————————————

  private bindKeyboard(): void {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (this.modalEl) this.closeModal();
        else if (this.run) this.openPause();
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        if (this.holdR) return;
        this.holdR = window.setTimeout(() => {
          this.holdR = 0;
          if (this.run) this.confirmRestart();
        }, 800);
      }
    });
    document.addEventListener('keyup', (e) => {
      if (e.key === 'r' || e.key === 'R') {
        if (this.holdR) {
          window.clearTimeout(this.holdR);
          this.holdR = 0;
        }
      }
    });
  }

  private bindVisibility(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.persist();
        sound.stopMusic();
      } else {
        this.syncMusic();
      }
    });
    window.addEventListener('beforeunload', () => this.persist());
  }
}

export const META = { rounds: ROUND_COUNT, slots: CONFIG.theoremSlots };
