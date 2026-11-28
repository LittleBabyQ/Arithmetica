# 数术 ARITHMETICA · 网页版

单机数字组合 + 轻量 Roguelike + 牌库构筑。纯前端、无后端、无账号，存档只在本机 `localStorage`。

- 设计文档：`../ideas/ARITHMETICA_数术_游戏设计与开发计划_V0.1.md`
- 规则裁决：`../ideas/ARITHMETICA_规则裁决记录_V0.1.md`
- 素材清单与替换规范：`../ideas/ARITHMETICA_素材清单与替换规范_V0.1.md`

## 环境要求

- Node.js ≥ 20（本机 24.15）
- 依赖只有 `vite` / `vitest` / `typescript`，`pnpm install` 一次即可

## 常用命令

```powershell
pnpm install          # 安装依赖
pnpm dev              # 开发服务器 http://localhost:5173
pnpm test             # 全部单元/流程/模拟测试（vitest）
pnpm typecheck        # 只做类型检查
pnpm build            # 类型检查 + 生产构建到 dist/
pnpm preview          # 预览构建产物 http://localhost:4173
pnpm simulate         # 自动策略模拟（30 个固定种子，输出粗平衡数据）
pnpm visual           # 生成截图用固定局面（.cache/fixtures）并写入 dist
```

## 目录结构

```
web/
  index.html
  public/assets/            # 真实素材放这里（现在为空，用程序化占位）
  src/
    core/                   # 纯逻辑：无 DOM、无存储、无网络
      patterns.ts           # 13 种牌型判定
      scoring.ts            # 计分（预览与出牌同一函数）
      rules.ts              # 由定理推导规则集
      commit.ts             # 出牌/弃牌/轮末的状态提交
      deck.ts               # 洗牌、抽牌、算符改造
      run.ts                # 状态机与行动校验（原子）
      shop.ts               # 商店生成/刷新/定价
      rng.ts                # 可复现随机源（mulberry32）
      save.ts               # 存档序列化与版本校验
    data/                   # 数值与文案（config / patterns / theorems / operators）
    ui/                     # 视图层（原生 DOM）
    audio/                  # 音效（WebAudio 合成占位，可切真实文件）
    assets/                 # 素材登记表与加载层
    styles/app.css          # 视觉基座（CSS 变量、响应式）
  tests/                    # 规则、流程、模拟、截图夹具
  scripts/                  # 静态检查工具：e2e（CDP）、素材夹具
```

## 测试与验收

- `pnpm test`：61+ 项，覆盖设计文档 §14 的 A01–A13、B01–B08、C01–C08（C06 由截图人工验收）。
- 自动策略模拟：30 个固定种子跑完整流程，校验不变量；当前贪心 bot **0/30 通关、平均第 4.57 轮**（bot 不会构筑流派，仅作引擎健壮性与粗平衡参考）。
- 截图与交互验收（零依赖，使用本机 Chrome + CDP）：
  ```powershell
  pnpm preview                                  # 另开一个终端
  pnpm visual                                   # 生成固定局面
  node scripts/e2e.mjs flow http://localhost:4173/
  node scripts/e2e.mjs shot game-desktop "http://localhost:4173/__harness.html?fixture=game" 1280 900 0
  node scripts/e2e.mjs shot game-mobile  "http://localhost:4173/__harness.html?fixture=game" 390 844 1
  ```

## 素材替换（重点）

现在所有视觉/音效都是**程序化占位**，不依赖任何图片或音频文件。你提供素材后：

1. 把文件放进 `public/assets/` 下约定路径（见《素材清单与替换规范》）；
2. 打开 `src/assets/manifest.ts`，把 `ASSET_MODE`（图片）或 `ICON_MODE`（图标）改成 `'file'`；
3. 重新构建即可，**不需要改任何游戏代码**。缺失的文件会自动回退到占位，不会白屏。

## 部署（Cloudflare Pages）

构建命令 `pnpm build`，输出目录 `dist`。因为 `vite.config.ts` 用了相对 `base: './'`，部署在子域名根路径或任何子目录都能正常工作。

## 已知限制

- 尚未实现 PWA 离线安装（裁决 R13，暂缓）。
- 未做多语言、音效音量滑杆、每日种子。
- 数值曲线尚未经过真人试玩验证；`pnpm simulate` 的数据只反映贪心 bot 的表现。
