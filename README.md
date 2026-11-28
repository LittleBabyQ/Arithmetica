# 数术 ARITHMETICA

一款单人数字组合 × 轻量 Roguelike × 牌库构筑的网页游戏。

从数字之间的关系里找出「证明」：同一组数字可以同时成立多个数学关系——那就是**多重证明**。用有限的出牌次数达成目标分数，在商店里买定理改写规则、用算符改造牌库，闯过 **9 卷 × 3 轮 = 27 轮**，每卷第 3 轮是带有特殊约束的「**悖论**」。

在线游玩：**https://arithmetica.littlebabyq.cn**

> 说明：正式素材（图片与音频）不在本仓库中，部署时从私有素材仓库注入。本地运行时游戏会**自动回退到程序化占位**（排版数字、符号图标、CSS 纹理、合成音），功能完整，可直接跑通全部流程。

## 玩法速览

- 每轮抽 8 张数字牌（0–9），选择 1–5 张出牌或弃牌
- 系统自动识别 13 种牌型：单数、对子、同数、奇偶、质数、整除、连续、等差、等比、和式、积式、递推、同余
- 计分：`基础点数 × 倍率`，匹配的牌型越多、倍率越高
- 每轮之间进入商店：**20 种定理**（改写规则，如「重新定义」「循环数轴」「加法重构」）与 **6 种算符**（增量、减量、复制、消元、反演、转化）
- 每卷第 3 轮是「悖论」：提前公布 1–2 条规则限制（如无额外证明、出牌上限 −1、偶数点数归零、禁止弃牌……）

完整设计：见 `docs/`（若存在）。

## 技术栈

- TypeScript + Vite（无框架，原生 DOM）
- Vitest（规则引擎与流程测试）
- 纯前端静态站点，无后端、无账号，存档仅存浏览器 localStorage
- 零依赖的 CDP 验收脚本（截屏 / 交互流程检查）

## 本地运行

```bash
cd web
pnpm install
pnpm dev        # http://localhost:5173
pnpm test       # 全部单元 / 流程测试
pnpm build      # 生产构建到 web/dist
pnpm preview    # 预览构建产物
```

> 本地没有素材文件时，`src/assets/manifest.ts` 里的素材开关仍会尝试加载；文件缺失会自动回退到占位，控制台可能有 404，但游戏可正常游玩。

## 目录结构

```
web/
  src/core/     纯逻辑：牌型、计分、规则、牌库、状态机、商店、存档
  src/data/     数值与文案配置（目标曲线、定理、算符、悖论）
  src/ui/       视图层（原生 DOM）
  src/assets/   素材登记表与加载层（可插拔、缺失自动回退）
  src/styles/   视觉基座与主题
  tests/        规则 / 流程 / 模拟 / 截图夹具
  scripts/      验收与素材处理工具
```

## 部署

推送到 `main` 后由 GitHub Actions 自动构建并发布到 Cloudflare Pages（见 `.github/workflows/deploy.yml`）。CI 会使用仓库 Secret 拉取私有素材仓库并注入 `web/public/assets/`，因此**本仓库不包含任何素材文件**。

## 许可与素材

- 代码：[`LICENSE`](LICENSE)——允许个人学习、研究与引用（须署名、注明出处），**禁止商用**；商业授权需书面许可。
- 素材：[`ASSETS.md`](ASSETS.md)——全部权利保留，不随代码授权。
- 隐私：[`PRIVACY.md`](PRIVACY.md)。

引用请注明：

> 来源：数术 ARITHMETICA · BabyQ
> https://github.com/LittleBabyQ/Arithmetica

## 版权

Copyright © 2026 BabyQ. All rights reserved.
