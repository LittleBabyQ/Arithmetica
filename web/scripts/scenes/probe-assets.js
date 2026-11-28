// 诊断：点继续进入对局后，检查卡片背景图是否真的加载
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (el) => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  click([...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('继续')));
  await sleep(700);

  const card = document.querySelector('.hand .card');
  const res = await fetch('./assets/fresh/cards/digit-2.webp');
  const icon = document.querySelector('.icon-img, .theorem-slot .icon');
  return {
    cards: document.querySelectorAll('.hand .card').length,
    hasArtClass: card ? card.className : null,
    bgImage: card ? getComputedStyle(card).backgroundImage.slice(0, 200) : null,
    fetchStatus: res.status,
    contentType: res.headers.get('content-type'),
    iconTag: icon ? icon.tagName : null,
    iconBox: icon ? `${getComputedStyle(icon).width}x${getComputedStyle(icon).height}` : null,
  };
})();
