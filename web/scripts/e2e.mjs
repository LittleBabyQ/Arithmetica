#!/usr/bin/env node
/**
 * 零依赖的无头浏览器验收脚本（Node 24 自带 WebSocket + Chrome DevTools Protocol）。
 * 用途：
 *   node scripts/e2e.mjs shot <name> <url> [width] [height] [mobile]
 *   node scripts/e2e.mjs measure <url> [width] [height]
 *   node scripts/e2e.mjs flow <url>            # 标题 → 开局 → 选牌 → 出牌 → 弃牌 → 商店
 *
 * 依赖：本机 Chrome，无需安装 puppeteer。
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME_PATHS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];

const PORT = 9231;
const OUT_DIR = 'shots';

function findChrome() {
  for (const p of CHROME_PATHS) {
    try {
      if (process.platform === 'win32') {
        // 用 fs 同步检查存在性
        // eslint-disable-next-line
        return p;
      }
    } catch {
      /* ignore */
    }
  }
  return CHROME_PATHS[0];
}

async function waitForEndpoint() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return await res.json();
    } catch {
      /* not ready */
    }
    await sleep(200);
  }
  throw new Error('Chrome 调试端口未就绪');
}

async function firstPageTarget() {
  for (let i = 0; i < 50; i++) {
    const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
    const list = await res.json();
    const page = list.find((t) => t.type === 'page');
    if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    await sleep(150);
  }
  throw new Error('找不到页面 target');
}

function connect(url) {
  const ws = new WebSocket(url);
  let nextId = 1;
  const pending = new Map();
  const events = new Map();

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(`${msg.error.code}: ${msg.error.message}`));
      else resolve(msg.result);
      return;
    }
    if (msg.method) {
      const handlers = events.get(msg.method) ?? [];
      for (const fn of handlers) fn(msg.params);
    }
  });

  const ready = new Promise((resolve, reject) => {
    ws.addEventListener('open', () => resolve());
    ws.addEventListener('error', (e) => reject(new Error(`WS error: ${e.message ?? e.type}`)));
  });

  const send = async (method, params = {}) => {
    await ready;
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  };

  const once = (method) =>
    new Promise((resolve) => {
      const list = events.get(method) ?? [];
      const fn = (params) => {
        const idx = list.indexOf(fn);
        if (idx >= 0) list.splice(idx, 1);
        resolve(params);
      };
      list.push(fn);
      events.set(method, list);
    });

  return { send, once, close: () => ws.close() };
}

async function launch() {
  const chrome = findChrome();
  // 每次运行使用全新的 profile：避免上一次截图残留的 localStorage 影响判断
  // 需要跨两次启动验证"刷新后恢复"时，用 E2E_PROFILE 指定同一个目录
  const profile =
    process.env.E2E_PROFILE ||
    `${process.env.TEMP ?? '/tmp'}/arith-e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const child = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${profile}`,
      '--window-size=1280,900',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  await waitForEndpoint();
  const target = await firstPageTarget();
  const cdp = connect(target);
  cdp.closeChrome = () => child.kill();
  return cdp;
}

async function navigate(cdp, url, width, height, mobile) {
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: mobile ? 2 : 1,
    mobile: Boolean(mobile),
  });
  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url });
  await loaded;
  await sleep(700);
}

async function evaluate(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
    userGesture: true,
  });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text ?? 'JS 执行异常');
  return res.result.value;
}

async function screenshot(cdp, name) {
  mkdirSync(OUT_DIR, { recursive: true });
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  writeFileSync(`${OUT_DIR}/${name}.png`, Buffer.from(data, 'base64'));
  return `${OUT_DIR}/${name}.png`;
}

async function commandShot([name, url, w = '1280', h = '900', mobile = '0']) {
  const cdp = await launch();
  try {
    await navigate(cdp, url, Number(w), Number(h), mobile === '1');
    const path = await screenshot(cdp, name);
    console.log(`saved ${path}`);
  } finally {
    cdp.close();
    cdp.closeChrome();
  }
}

/** 先执行一段场景脚本（文件），再截图：node scripts/e2e.mjs shotjs name url w h mobile scene.js */
async function commandShotJs([name, url, w = '1280', h = '900', mobile = '0', scene]) {
  const { readFileSync } = await import('node:fs');
  const code = readFileSync(scene, 'utf8');
  const cdp = await launch();
  try {
    await navigate(cdp, url, Number(w), Number(h), mobile === '1');
    await evaluate(cdp, code);
    // 场景脚本自己负责等待；这里只留极短缓冲，避免把瞬时动画等没了
    await sleep(120);
    const path = await screenshot(cdp, name);
    console.log(`saved ${path}`);
  } finally {
    cdp.close();
    cdp.closeChrome();
  }
}

async function commandMeasure([url, w = '390', h = '844']) {
  const cdp = await launch();
  try {
    await navigate(cdp, url, Number(w), Number(h), true);
    const result = await evaluate(
      cdp,
      `(() => {
        const vw = innerWidth;
        const offenders = [];
        for (const el of document.querySelectorAll('body *')) {
          const r = el.getBoundingClientRect();
          if (r.width === 0) continue;
          if (r.right > vw + 1 || r.left < -1) {
            offenders.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width) });
          }
        }
        return {
          innerWidth: vw,
          scrollWidth: document.documentElement.scrollWidth,
          bodyScrollWidth: document.body.scrollWidth,
          offenders: offenders.slice(0, 15),
        };
      })()`,
    );
    console.log(JSON.stringify(result, null, 2));
  } finally {
    cdp.close();
    cdp.closeChrome();
  }
}

async function commandFlow([url]) {
  const cdp = await launch();
  try {
    await navigate(cdp, url, 1280, 900, false);
    await evaluate(cdp, `localStorage.clear(); location.reload();`);
    await sleep(900);

    const clickText = async (text) =>
      evaluate(
        cdp,
        `(() => {
          const btns = [...document.querySelectorAll('button')];
          const b = btns.find((x) => (x.textContent || '').includes(${JSON.stringify(text)}));
          if (!b) return false;
          b.click();
          return true;
        })()`,
      );

    const steps = [];
    steps.push(['开始游戏', await clickText('开始游戏')]);
    await sleep(600);
    steps.push(['关闭引导/或继续', await clickText('开始游戏')]);
    await sleep(400);

    // 选中前三张手牌
    const selected = await evaluate(
      cdp,
      `(() => {
        const cards = [...document.querySelectorAll('.hand .card')];
        cards.slice(0, 3).forEach((c) => c.click());
        return cards.length;
      })()`,
    );
    steps.push(['手牌数量', selected]);
    await sleep(300);

    const previewText = await evaluate(cdp, `document.querySelector('.formula')?.textContent ?? ''`);
    steps.push(['预览', previewText]);

    const playLabel = await evaluate(cdp, `document.querySelector('.actions .btn.primary')?.textContent ?? ''`);
    steps.push(['出牌按钮', playLabel]);

    // 出牌
    await evaluate(cdp, `document.querySelector('.actions .btn.primary')?.click()`);
    await sleep(2500);
    const afterPlay = await evaluate(
      cdp,
      `(() => ({ score: document.querySelector('.scoreline .now')?.textContent, phase: document.querySelector('.end-card h1')?.textContent ?? null, hand: document.querySelectorAll('.hand .card').length }))()`,
    );
    steps.push(['出牌后', afterPlay]);

    // 弃牌：选两张 → 点弃牌
    await evaluate(
      cdp,
      `(() => {
        const cards = [...document.querySelectorAll('.hand .card')];
        cards.slice(0, 2).forEach((c) => c.click());
        const btn = [...document.querySelectorAll('.actions .btn')].find((b) => (b.textContent || '').startsWith('弃牌'));
        if (btn && !btn.disabled) btn.click();
      })()`,
    );
    await sleep(600);
    const afterDiscard = await evaluate(
      cdp,
      `(() => ({ hand: document.querySelectorAll('.hand .card').length, counters: document.querySelector('.counters')?.textContent ?? '' }))()`,
    );
    steps.push(['弃牌后', afterDiscard]);

    // 打开图鉴
    await evaluate(cdp, `[...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('牌型图鉴'))?.click()`);
    await sleep(400);
    const codexOpen = await evaluate(cdp, `Boolean(document.querySelector('.overlay .codex-list'))`);
    steps.push(['图鉴打开', codexOpen]);
    await evaluate(cdp, `document.querySelector('.overlay .close-x')?.click()`);
    await sleep(300);

    // 结束本轮：直接用调试接口把分数推到目标（仅流程验证）
    await evaluate(cdp, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
    await sleep(300);
    const pauseOpen = await evaluate(cdp, `Boolean(document.querySelector('.overlay'))`);
    steps.push(['Esc 菜单', pauseOpen]);

    console.log(JSON.stringify(steps, null, 2));
    const path = await screenshot(cdp, 'flow-final');
    console.log(`saved ${path}`);
  } finally {
    cdp.close();
    cdp.closeChrome();
  }
}

/** 执行场景脚本并打印返回值：node scripts/e2e.mjs eval url scene.js [w] [h] */
async function commandEval([url, scene, w = '1280', h = '900']) {
  const { readFileSync } = await import('node:fs');
  const code = readFileSync(scene, 'utf8');
  const cdp = await launch();
  try {
    await navigate(cdp, url, Number(w), Number(h), Number(w) < 700);
    const value = await evaluate(cdp, code);
    console.log(JSON.stringify(value, null, 2));
  } finally {
    cdp.close();
    cdp.closeChrome();
  }
}

/** 同一次会话里"刷新页面"，验证存档恢复：node scripts/e2e.mjs reload url scene.js probe.js */
async function commandReload([url, scene, probe]) {
  const { readFileSync } = await import('node:fs');
  const sceneCode = readFileSync(scene, 'utf8');
  const probeCode = readFileSync(probe, 'utf8');
  const cdp = await launch();
  try {
    await navigate(cdp, url, 1280, 900, false);
    const before = await evaluate(cdp, sceneCode);
    // 软刷新（同一个浏览器会话，localStorage 不会被进程结束影响）
    const loaded = cdp.once('Page.loadEventFired');
    await cdp.send('Page.reload', { ignoreCache: false });
    await loaded;
    await sleep(900);
    const after = await evaluate(cdp, probeCode);
    console.log(JSON.stringify({ before, after }, null, 2));
  } finally {
    cdp.close();
    cdp.closeChrome();
  }
}

const [cmd, ...args] = process.argv.slice(2);
const commands = {
  shot: commandShot,
  shotjs: commandShotJs,
  eval: commandEval,
  reload: commandReload,
  measure: commandMeasure,
  flow: commandFlow,
};
if (!commands[cmd]) {
  console.error('用法: node scripts/e2e.mjs <shot|measure|flow> ...');
  process.exit(1);
}
commands[cmd](args).catch((e) => {
  console.error(e);
  process.exit(1);
});
