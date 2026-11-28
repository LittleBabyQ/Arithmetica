import { AUDIO_ASSETS, assetUrl, audioModeOf, type AudioKey } from '../assets/manifest';

/** 短音效键 */
export type SfxKey =
  | 'sfx.select'
  | 'sfx.deselect'
  | 'sfx.play'
  | 'sfx.discard'
  | 'sfx.count'
  | 'sfx.coin'
  | 'sfx.clear'
  | 'sfx.fail'
  | 'sfx.shop';

/** BGM 键 */
export type MusicKey = 'bgm.main' | 'bgm.shop' | 'bgm.boss';

/**
 * 音频管理：
 * - 音效与音乐各自独立的开关与音量（0–100，10% 一档）
 * - 素材就位时播放真实 mp3；未就位时用 WebAudio 合成占位（永不报错）
 */
export class SoundManager {
  private sfxEnabled = true;
  private musicEnabled = true;
  private sfxVolume = 0.7;
  private musicVolume = 0.35;
  private bgm: HTMLAudioElement | null = null;
  private bgmKey: MusicKey | null = null;
  private ctx: AudioContext | null = null;

  // ————— 开关与音量 —————

  setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (!enabled) this.stopMusic();
    else if (this.bgmKey) {
      const key = this.bgmKey;
      this.bgmKey = null;
      this.startMusic(key);
    }
  }

  setSfxVolume(volume0to100: number): void {
    this.sfxVolume = Math.max(0, Math.min(100, volume0to100)) / 100;
  }

  setMusicVolume(volume0to100: number): void {
    this.musicVolume = Math.max(0, Math.min(100, volume0to100)) / 100;
    if (this.bgm) this.bgm.volume = this.musicVolume;
  }

  getSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  getMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  getSfxVolume(): number {
    return Math.round(this.sfxVolume * 100);
  }

  getMusicVolume(): number {
    return Math.round(this.musicVolume * 100);
  }

  // ————— 音效 —————

  /** 首次用户手势后解锁音频（浏览器自动播放策略） */
  private ensureCtx(): AudioContext | null {
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return null;
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private synth(key: SfxKey): void {
    const ctx = this.ensureCtx();
    if (!ctx || this.sfxVolume <= 0) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const spec: Record<SfxKey, [number, number, OscillatorType]> = {
      'sfx.select': [660, 0.06, 'sine'],
      'sfx.deselect': [420, 0.05, 'sine'],
      'sfx.play': [520, 0.09, 'triangle'],
      'sfx.discard': [300, 0.1, 'sawtooth'],
      'sfx.count': [880, 0.04, 'square'],
      'sfx.coin': [1046, 0.06, 'sine'],
      'sfx.clear': [659, 0.18, 'triangle'],
      'sfx.fail': [180, 0.3, 'sawtooth'],
      'sfx.shop': [392, 0.08, 'sine'],
    };
    const [freq, dur, type] = spec[key];
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.08 * this.sfxVolume), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  play(key: SfxKey): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const spec = AUDIO_ASSETS[key];
    if (spec && audioModeOf(spec) === 'file') {
      try {
        const audio = new Audio(assetUrl(spec.path));
        audio.volume = this.sfxVolume;
        void audio.play().catch(() => undefined);
        return;
      } catch {
        /* 回退到合成音 */
      }
    }
    this.synth(key);
  }

  // ————— BGM —————

  startMusic(key: MusicKey): void {
    if (!this.musicEnabled || this.musicVolume <= 0) {
      this.stopMusic();
      return;
    }
    if (this.bgmKey === key && this.bgm && !this.bgm.paused) {
      this.bgm.volume = this.musicVolume;
      return;
    }
    const spec = AUDIO_ASSETS[key];
    if (!spec || audioModeOf(spec) !== 'file') return;

    this.stopMusic();
    try {
      const audio = new Audio(assetUrl(spec.path));
      audio.loop = true;
      audio.volume = this.musicVolume;
      void audio.play().catch(() => undefined);
      this.bgm = audio;
      this.bgmKey = key;
    } catch {
      /* 忽略：BGM 失败不影响游戏 */
    }
  }

  stopMusic(): void {
    if (this.bgm) {
      this.bgm.pause();
      this.bgm.currentTime = 0;
      this.bgm = null;
    }
    this.bgmKey = null;
  }

  /** 按当前场景切换 BGM（传 null 表示安静，例如标题页/暂停） */
  syncMusic(key: MusicKey | null): void {
    if (!key) {
      this.stopMusic();
      return;
    }
    this.startMusic(key);
  }

  hasMusic(): boolean {
    return this.bgmKey !== null;
  }
}

export const sound = new SoundManager();
