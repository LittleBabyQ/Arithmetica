(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (el) => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  click([...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('继续')));
  await sleep(700);

  let anims = 0;
  const hand = document.querySelector('.hand');
  hand.addEventListener('animationstart', () => { anims += 1; }, true);

  const first = document.querySelector('.hand .card');
  window.__firstCard = first;
  anims = 0;
  click(first);                       // 选中
  await sleep(250);
  const afterSelect = {
    sameNode: window.__firstCard === document.querySelector('.hand .card'),
    animations: anims,
    selected: document.querySelectorAll('.hand .card.selected').length,
    orderBadge: document.querySelector('.hand .card .order')?.textContent ?? null,
    previewText: document.querySelector('.formula')?.textContent ?? '',
    playLabel: document.querySelector('.actions .btn.primary')?.textContent ?? '',
  };
  anims = 0;
  click(first);                       // 取消
  await sleep(250);
  const afterDeselect = {
    sameNode: window.__firstCard === document.querySelector('.hand .card'),
    animations: anims,
    selected: document.querySelectorAll('.hand .card.selected').length,
    orderBadge: document.querySelector('.hand .card .order')?.textContent ?? null,
  };
  return { afterSelect, afterDeselect };
})();
