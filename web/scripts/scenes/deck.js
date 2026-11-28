// 场景：打开牌库浏览器（对局中）
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (el) => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const byText = (t) => [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes(t));
  click(byText('跳过'));
  await sleep(200);
  click(byText('开始游戏'));
  await sleep(350);
  click(byText('牌库'));
  await sleep(350);
})();
