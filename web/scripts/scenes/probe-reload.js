// 刷新后的探针：验证"重新打开 → 停在标题页 + 进度冻结"
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await sleep(300);
  const raw = localStorage.getItem('arithmetica.save.v1');
  let saved = null;
  try {
    saved = raw ? JSON.parse(raw) : null;
  } catch {
    saved = 'corrupt';
  }
  const clock = [...document.querySelectorAll('[data-clock]')].map((n) => n.textContent).join('');
  return {
    hasSave: Boolean(raw),
    savedPhase: saved && saved.phase ? saved.phase : null,
    savedScore: saved && typeof saved.score === 'number' ? saved.score : null,
    savedElapsedMs: saved && typeof saved.elapsedMs === 'number' ? saved.elapsedMs : null,
    showingTitle: Boolean(document.querySelector('.title-screen')),
    showingBoard: Boolean(document.querySelector('.hand')),
    continueButton: [...document.querySelectorAll('button')].map((b) => b.textContent).find((t) => (t || '').includes('继续')) ?? null,
    titleClockText: clock,
    tutorialOpen: Boolean(document.querySelector('.overlay .tutorial-demo')),
  };
})();
