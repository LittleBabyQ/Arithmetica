// 场景：商店里点开「转化」算符，展示牌库目标选择界面
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (el) => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const btn = [...document.querySelectorAll('.offer .btn')].find((b) => (b.textContent || '').includes('改造牌库'));
  click(btn);
  await sleep(300);
  // 选数字 3 的牌，再选目标数字 7
  const cells = [...document.querySelectorAll('.overlay .deck-grid .deck-cell')];
  click(cells[3]);
  await sleep(200);
  const digits = [...document.querySelectorAll('.overlay .digit-pick')];
  click(digits[7]);
  await sleep(400);
})();
