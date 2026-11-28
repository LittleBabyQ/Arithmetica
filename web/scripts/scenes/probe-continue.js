// 刷新后点「继续」：验证回到对局、计时继续走
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (el) => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const cont = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('继续'));
  const label = cont?.textContent ?? null;
  click(cont);
  await sleep(300);
  const clockBefore = document.querySelector('[data-clock]')?.textContent ?? null;
  const board = Boolean(document.querySelector('.hand'));
  const roundChip = [...document.querySelectorAll('.chip')].map((c) => c.textContent).slice(0, 2);
  await sleep(1600);
  const clockAfter = document.querySelector('[data-clock]')?.textContent ?? null;
  return { label, board, roundChip, clockBefore, clockAfter, ticking: clockBefore !== clockAfter };
})();
