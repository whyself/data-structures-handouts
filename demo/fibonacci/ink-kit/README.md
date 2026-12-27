# InkKit · 全站共享可复用算法可视化手绘组件库

本目录（`demo/ink-kit/`）与全站复习站 `DataStructures/site/ink-kit/` 的核心样式、Token 与壳脚本保持 **100% 同步**，沉淀了固定的**白纸黑墨手绘 + 暖陶橘（`#D97757` / `#B85D3E`）**视觉语言与通用交互组件，零构建，支持本地服务及 `file://` 双击离线运行：

```html
<link rel="stylesheet" href="ink-kit/ink-fonts.css">
<link rel="stylesheet" href="ink-kit/ink-theme.css">
<link rel="stylesheet" href="ink-kit/site-extra.css">
<script defer src="ink-kit/ink-components.js"></script>
<script defer src="ink-kit/site-shell.js"></script>
```

## 包含文件（与 `site/ink-kit/` 同步）

1. **`ink-fonts.css`**：离线本机完整中文字体栈（`--ink-font-kai` 文楷 / `--ink-font-marker` 漫黑）。
2. **`ink-theme.css`**：核心色彩与排版 Token（`--page: #ffffff`、`--ink: #20201f`、`--sub: #656562`、`--orange: #D97757`、`--copper: #B85D3E`、`--water-base: #adada9`、`--line: #dededb`）、最大宽 `1150px` 横向无框构图、手绘按钮、势能量杯、度数桶、一镜到底折线、可视化证明与自由沙盒审计面板。
3. **`site-extra.css`**：全站轻量扩展样式（顶部 `← 目录` 面包屑、章节编号徽标、底部前后讲顺序阅读条 `.chapterPager`、嵌入态防双栏样式 `.isEmbedded` 与通用算法图元）。
4. **`ink-components.js`**（`window.InkKit`）：持久节点 620ms 飞移画布 `InkCanvas`、`computeForestCoords`、固定高度动态刻度 `Vessel` 量杯、一镜到底压缩与对数 PCHIP `ZoomChart`。
5. **`site-shell.js`**（`window.SiteShell`）：唯一 12 讲目录注册表、`mountChapter`（支持 `siteRoot` 与 iframe 嵌入防双栏及高度同步）、`renderHome`，以及统一持久化至 `localStorage['ds_site_face_v1']` 的跨页/跨帧字体切换。
