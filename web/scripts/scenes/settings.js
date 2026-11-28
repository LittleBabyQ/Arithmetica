(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (el) => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const byText = (t) => [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes(t));
  click(byText('继续'));
  await sleep(700);
  click(byText('菜单'));
  await sleep(350);
  click(byText('音频设置'));
  await sleep(400);
})();
