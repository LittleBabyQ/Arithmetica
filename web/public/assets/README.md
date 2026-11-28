# 素材目录

本目录下的 `fresh/` 与 `icons/` **不在公开仓库中**：部署时由 GitHub Actions 从私有仓库 `LittleBabyQ/Arithmetica-Assets` 注入。

- 本地开发没有素材也能正常游玩：缺失文件会自动回退到程序化占位（排版数字、符号图标、CSS 纹理、合成音）。
- 素材的权利与使用限制见仓库根目录的 [`ASSETS.md`](../../../ASSETS.md)。

预期结构（注入后）：

```
public/assets/
  fresh/bg/{table,table-mobile,paper}.webp
  fresh/brand/{logo,title-art,parallax-ring}.webp
  fresh/cards/{face,back,frame,digit-0..9}.webp
  fresh/audio/{select,deselect,play,discard,count,coin,round-clear,fail,shop,bgm-main,bgm-shop,boss}.mp3
  icons/<34 个 SVG>
```
