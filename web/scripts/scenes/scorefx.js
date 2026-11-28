// 场景：计分动画 —— 新局，跳过引导，选一张牌出牌，捕捉逐项计分过程
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (el) => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const byText = (text) =>
    [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes(text));

  click(byText('跳过'));
  await sleep(250);
  click(byText('开始游戏'));
  await sleep(350);

  // 单张牌永远合法（单数）
  click(document.querySelector('.hand .card'));
  await sleep(200);
  click(document.querySelector('.actions .btn.primary'));
  await sleep(520);
})();
