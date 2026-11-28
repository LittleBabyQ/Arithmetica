// 场景：在标题页点「继续」，用于截取移动端对局布局
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const cont = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('继续'));
  cont?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await sleep(800);
})();
