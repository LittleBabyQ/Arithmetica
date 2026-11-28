// 场景：打开牌型图鉴（对局中）
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (el) => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  ['跳过', '开始游戏'].forEach((t) => {
    const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes(t));
    click(b);
  });
  await sleep(400);
  click([...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('牌型图鉴')));
  await sleep(350);
})();
