// 场景：标题页（跳过首次引导，等漩涡动画跑几帧）
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const skip = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('跳过'));
  skip?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await sleep(900);
})();
