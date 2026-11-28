(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (el) => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const byText = (t) => [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes(t));
  click(byText('继续'));
  await sleep(600);
  click(byText('菜单'));
  await sleep(300);
  click(byText('音频设置'));
  await sleep(350);
  const before = [...document.querySelectorAll('.audio-toggle')].map((b) => b.textContent + '/' + b.getAttribute('aria-pressed'));
  const slider = document.querySelector('.slider');
  slider.value = '30';
  slider.dispatchEvent(new Event('input', { bubbles: true }));
  await sleep(300);
  const after = [...document.querySelectorAll('.audio-toggle')].map((b) => b.textContent + '/' + b.getAttribute('aria-pressed'));
  const stored = localStorage.getItem('arithmetica.settings.v1');
  return { before, after, stored };
})();
