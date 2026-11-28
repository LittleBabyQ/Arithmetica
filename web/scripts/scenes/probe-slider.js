(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (el) => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const byText = (t) => [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes(t));
  click(byText('继续')); await sleep(600);
  click(byText('菜单')); await sleep(300);
  click(byText('音频设置')); await sleep(350);

  const sheetBefore = document.querySelector('.overlay .sheet');
  const sliders = [...document.querySelectorAll('.slider')];
  let rebuilt = 0;
  const observer = new MutationObserver(() => { rebuilt += 1; });
  observer.observe(document.querySelector('.overlay'), { childList: true, subtree: true });

  // 模拟拖动：连续 5 次 input
  for (const v of [10, 20, 30, 40, 50]) {
    sliders[0].value = String(v);
    sliders[0].dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(60);
  }
  observer.disconnect();

  return {
    sameSheetNode: sheetBefore === document.querySelector('.overlay .sheet'),
    mutationBatches: rebuilt,
    sfxValueLabel: document.querySelector('.audio-value')?.textContent ?? null,
    stored: localStorage.getItem('arithmetica.settings.v1'),
  };
})();
