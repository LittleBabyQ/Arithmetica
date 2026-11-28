(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (el) => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  click([...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('继续')));
  await sleep(700);
  const panel = () => document.querySelector('[data-slot="preview"]');
  const h0 = panel().getBoundingClientRect().height;
  const cards = [...document.querySelectorAll('.hand .card')];
  const hs = [h0];
  for (const c of cards.slice(0, 5)) {
    click(c); await sleep(120); hs.push(panel().getBoundingClientRect().height);
  }
  for (const c of cards.slice(0, 5)) {
    click(c); await sleep(120); hs.push(panel().getBoundingClientRect().height);
  }
  return { heights: hs, stable: new Set(hs).size === 1, docHeight: document.documentElement.scrollHeight };
})();
