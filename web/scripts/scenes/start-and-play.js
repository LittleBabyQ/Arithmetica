// 场景：开一局并打出一手牌（用于验证"关掉网页再打开"的恢复行为）
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (el) => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const byText = (t) => [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes(t));

  click(byText('跳过'));
  await sleep(200);
  click(byText('开始游戏'));
  await sleep(400);
  click(document.querySelector('.hand .card'));
  await sleep(150);
  click(document.querySelector('.actions .btn.primary'));
  await sleep(2200);
  return {
    score: document.querySelector('.scoreline .now')?.textContent ?? null,
    phase: document.querySelector('.counters') ? 'playing' : 'other',
  };
})();
