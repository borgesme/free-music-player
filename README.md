# 免费音乐播放器

基于 `https://ios.25pan.com/music` 进行交互和视觉复刻的 Vue 3 音乐播放器。项目默认通过 Vite 代理请求参考站真实接口：`https://ios.25pan.com/api/v1/freemusic/*`。

这个仓库当前的开发目标不是做一个“类似”的播放器，而是尽量还原参考站的布局、动效、hover 状态和播放交互。每次 UI 改动都应先对照参考站，再用浏览器验证实际行为。

## 技术栈

- Vue 3 + TypeScript + Vite
- Pinia 状态管理
- Tailwind CSS v4
- Lucide Vue 图标
- Playwright 驱动的视觉和交互校验
- 参考站接口代理：`/api/v1/freemusic/*`

## 当前重点

- 首页歌单：支持分页追加和无限滚动，刷新后歌单数据不丢失。
- 歌单详情：进入歌单后展示完整歌曲列表；歌曲行右侧固定为“时长列 + 操作按钮列”，hover 后显示收藏、下载、添加到歌单。
- 底部播放器：保留参考站式播放进度、播放列表、歌词按钮、音质选择、音量弹层和 hover 行为。
- 全屏播放器：默认隐藏控制按钮，hover 后显示；歌词、封面、黑胶唱片和探针交互按参考站对齐。
- 主题样式：深色和浅色主题都需要单独对照，不能只验证深色主题。

## 开发约定

- 优先复刻参考站实际行为。没有看到播放器时，先播放或进入一个歌单让播放器出现。
- 不要为了修布局删掉已有交互。尤其是歌曲行 hover 按钮、播放器右侧按钮、歌词模式切换、播放列表面板等。
- UI 微调要看真实 DOM 和 computed style，避免只凭截图猜。
- 所有播放器和歌单交互变更，至少用浏览器脚本验证一次 hover、点击或滚动行为。
- 资源优先复用仓库已有文件，例如探针图片：`src/assets/images/pointer.png`。

## 运行

```bash
pnpm install --store-dir D:\.pnpm-store
pnpm dev
```

打开：

```text
http://localhost:5173/
```

如果端口被占用，Vite 会提示实际端口；本地验证脚本常用 `http://127.0.0.1:5174/`。

## 构建

```bash
pnpm build
```

构建会先运行 `vue-tsc -b`，再执行 `vite build`。改动完成前不要只依赖肉眼判断，至少跑一次构建。

## 参考站静态资源预览

如果用 Live Server 打开 `ios.25pan.com/music.html`，需要单独启动本地 API 代理：

```bash
pnpm proxy
```

然后打开：

```text
http://127.0.0.1:5500/ios.25pan.com/music.html
```

代理默认监听 `http://127.0.0.1:5173`，转发 `/api/*`、`/uploads/*` 和 `/favicon.ico` 到 `https://ios.25pan.com`。如需改端口：

```bash
PROXY_PORT=5174 pnpm proxy
```

## 视觉和交互校对

基础视觉校对：

```bash
pnpm visual:check
```

只校对宽屏：

```bash
pnpm visual:check:wide
```

播放器专项：

```bash
pnpm visual:player
pnpm visual:full-player
```

脚本输出在 `artifacts/visual/`：

- `ref-*.png`：参考图
- `app-*.png`：当前实现图
- `diff-*.png`：像素差异图
- `report.json`：差异像素比例和关键元素 computed style 对比

对交互类问题，建议直接写 Playwright 探针验证，例如：

- 首页滚动后 `.playlist-card` 数量是否增加。
- 进入第一个歌单后 `.sl-row` 是否展示完整数量。
- hover 歌曲行后 `.sl-btns` 是否显示。
- hover 音量按钮后 `.vol-popup` 是否显示，点击是否静音，拖拽是否改变音量。

## 目录说明

```text
src/api/              参考站 API 封装和数据归一化
src/components/       页面、播放器、歌单详情和设置组件
src/stores/           Pinia store：播放器、歌单、设置、用户歌单
src/styles/           基础样式、歌单样式、播放器样式和参考覆盖
src/assets/images/    本地图片资源，例如 pointer.png
scripts/              API 代理、视觉校对和播放器检查脚本
ios.25pan.com/        参考站静态资源快照
```
