#!/usr/bin/env node
/**
 * 把「可视化验收」所需的夹具页面写进 dist：
 *   - dist/__fixtures__/*.json  （由 tests/fixtures.test.ts 生成，见 package.json 的 fixtures 脚本）
 *   - dist/__harness.html       （把夹具写进 localStorage 后跳回首页）
 *
 * 这些文件只用于本地截图/回归，不属于正式产物（部署时可在 CI 里跳过）。
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const SRC = '.cache/fixtures';

if (!existsSync(DIST)) {
  console.error('dist 不存在，先执行 pnpm build');
  process.exit(1);
}

if (!existsSync(SRC)) {
  console.warn(`没有找到 ${SRC}，先执行 pnpm fixtures`);
} else {
  const out = join(DIST, '__fixtures__');
  mkdirSync(out, { recursive: true });
  for (const file of readdirSync(SRC)) {
    if (file.endsWith('.json')) copyFileSync(join(SRC, file), join(out, file));
  }
  console.log(`copied fixtures -> ${out}`);
}

const harness = `<!doctype html><meta charset="utf-8"><title>fixture harness</title>
<script>
(async () => {
  const q = new URLSearchParams(location.search);
  const name = q.get('fixture') || 'game';
  const res = await fetch('./__fixtures__/' + name + '.json');
  const json = await res.json();
  localStorage.setItem('arithmetica.save.v2', JSON.stringify(json));
  localStorage.setItem('arithmetica.settings.v1', JSON.stringify({ sfxEnabled: true, musicEnabled: true, sfxVolume: 70, musicVolume: 35, tutorialSeen: true }));
  location.replace('./');
})();
</script>`;

writeFileSync(join(DIST, '__harness.html'), harness, 'utf8');
console.log('wrote dist/__harness.html');
