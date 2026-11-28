/**
 * 标题页实时漩涡：用 Canvas 画一条对数螺线轨道，
 * 轨道上分布着极小的数学符号，整体缓慢旋转，鼠标有轻微视差。
 * 无外部素材、无依赖；尊重 prefers-reduced-motion（只画一帧）。
 */

interface Particle {
  /** 螺线参数 */
  t: number;
  /** 三条臂的相位 */
  arm: number;
  /** 字符索引 */
  glyph: number;
  size: number;
  alpha: number;
}

const GLYPHS = ['0', '1', '2', '3', '5', '7', '8', '+', '−', '×', '÷', '=', '∑', '∏', '∞', '≡', '△', '●'];

export interface TitleFxHandle {
  destroy(): void;
}

export function mountTitleFx(canvas: HTMLCanvasElement): TitleFxHandle {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { destroy: () => undefined };

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  let width = 0;
  let height = 0;
  let cx = 0;
  let cy = 0;
  let scale = 1;

  const particles: Particle[] = [];
  const ARMS = 3;
  const PER_ARM = 90;
  for (let arm = 0; arm < ARMS; arm++) {
    for (let i = 0; i < PER_ARM; i++) {
      const t = i / PER_ARM;
      particles.push({
        t,
        arm: (arm / ARMS) * Math.PI * 2,
        glyph: Math.floor(Math.random() * GLYPHS.length),
        size: 8 + (1 - t) * 7 + Math.random() * 2,
        alpha: 0.12 + (1 - t) * 0.5 + Math.random() * 0.15,
      });
    }
  }

  let mx = 0;
  let my = 0;
  let targetX = 0;
  let targetY = 0;

  const resize = (): void => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = width / 2;
    cy = height / 2;
    scale = Math.min(width, height) * 0.44;
  };

  const colors = (): { ink: string; accent: string } => {
    const style = getComputedStyle(document.documentElement);
    return {
      ink: style.getPropertyValue('--text').trim() || '#F4EAD5',
      accent: style.getPropertyValue('--accent').trim() || '#D8B778',
    };
  };

  let raf = 0;
  let start = performance.now();

  const draw = (now: number): void => {
    const ang = reduced ? 0 : (now - start) / 1000;
    mx += (targetX - mx) * 0.06;
    my += (targetY - my) * 0.06;

    ctx.clearRect(0, 0, width, height);
    const { ink, accent } = colors();

    // 背景极淡的同心圆，给"图纸"感
    ctx.save();
    ctx.translate(cx + mx * 14, cy + my * 14);
    for (let r = 0.22; r <= 1.001; r += 0.13) {
      ctx.beginPath();
      ctx.arc(0, 0, scale * r, 0, Math.PI * 2);
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.045;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();

    // 螺线轨道：每 10 个粒子连一条非常淡的曲线
    ctx.save();
    ctx.globalAlpha = 0.1;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    for (let arm = 0; arm < ARMS; arm++) {
      ctx.beginPath();
      for (let i = 0; i < PER_ARM; i++) {
        const t = i / PER_ARM;
        const theta = t * 3.1 + ang * 0.22 + (arm / ARMS) * Math.PI * 2;
        const r = scale * Math.pow(t, 1.35);
        const x = cx + Math.cos(theta) * r + mx * 14;
        const y = cy + Math.sin(theta) * r * 0.92 + my * 14;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 符号粒子
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of particles) {
      const theta = p.t * 3.1 + ang * 0.22 + p.arm;
      const r = scale * Math.pow(p.t, 1.35);
      const x = cx + Math.cos(theta) * r + mx * 18 + Math.sin(ang * 0.7 + p.t * 6) * 1.6;
      const y = cy + Math.sin(theta) * r * 0.92 + my * 18 + Math.cos(ang * 0.6 + p.t * 5) * 1.6;
      const pulse = 0.82 + Math.sin(ang * 1.6 + p.t * 9) * 0.18;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * pulse));
      ctx.fillStyle = p.t < 0.35 ? accent : ink;
      ctx.font = `${(p.size * (0.85 + p.t * 0.35)).toFixed(1)}px "Constantia", Georgia, serif`;
      ctx.fillText(GLYPHS[p.glyph]!, x, y);
    }

    // 中心光核
    const grad = ctx.createRadialGradient(cx + mx * 10, cy + my * 10, 0, cx + mx * 10, cy + my * 10, scale * 0.42);
    grad.addColorStop(0, 'rgba(216,183,120,0.16)');
    grad.addColorStop(1, 'rgba(216,183,120,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    if (!reduced) raf = requestAnimationFrame(draw);
  };

  const onMove = (e: PointerEvent): void => {
    const rect = canvas.getBoundingClientRect();
    targetX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    targetY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
  };

  const onResize = (): void => {
    resize();
    if (reduced) draw(performance.now());
  };

  resize();
  raf = requestAnimationFrame(draw);
  window.addEventListener('resize', onResize);
  window.addEventListener('pointermove', onMove, { passive: true });

  const onVisibility = (): void => {
    if (reduced) return;
    if (document.hidden) {
      cancelAnimationFrame(raf);
    } else {
      start += performance.now() - start - (performance.now() - start); // 保持相位连续
      raf = requestAnimationFrame(draw);
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  return {
    destroy: () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
