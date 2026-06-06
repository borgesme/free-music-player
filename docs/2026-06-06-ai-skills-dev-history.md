---
title: 免费音乐播放器项目开发历史与 AI Skills 复盘
date: 2026-06-06
project: D:\Project\0604-free-music
tags: [project-history, ai-skills, codex, frontend, ui-restore]
source: project-history-synthesis
---

# 免费音乐播放器项目开发历史与 AI Skills 复盘

## 证据范围

| 来源 | 作用 | 结论可信度 |
|---|---|---|
| Git 历史 | 仓库层最终落盘状态 | 中：当前只有一个提交，无法反映真实迭代顺序 |
| Codex 会话历史 | 还原 2026-06-03 到 2026-06-06 的任务推进 | 高：能看到用户目标、纠偏点、完成摘要和技能使用 |
| `README.md` | 当前项目目标、运行方式、验证约定 | 高：描述了项目最终约束 |
| `docs/site-interaction-audit/` | 参考站交互审计、截图和修复规格 | 高：是复刻过程的核心证据 |
| `scripts/*.mjs` | 自动审计、像素比对、播放器专项验证 | 高：证明验证流程已工程化 |
| `src/` | 当前实现结构和业务边界 | 高：证明最终架构形态 |

重要限制：Git 可见历史只有 `554f82b feat: codex music player` 一个提交，因此本文的阶段划分不是 commit chronology，而是基于 Codex 会话、文件时间线、文档与源码证据重建的开发历史。

## 问题对比表

| 问题/主题 | 现象/信号 | 核心判断 | 当前结论 | 影响 |
|---|---|---|---|---|
| Git 历史被压缩 | `git log` 和 reflog 都只显示一个最终提交 | 不能只依赖 Git 还原项目过程 | 需要组合 Codex 会话、docs、artifacts 和源码结构分析 | 文档必须区分事实与推断 |
| 目标从播放器转为参考站复刻 | 早期目标是 Mac 风格音乐播放器，随后多次强调对照 `https://ios.25pan.com/music` | 项目核心不是做类似产品，而是高精度还原参考站 | UI、交互、API、验证流程都围绕参考站展开 | 决定了 `ui-ux-pro-max` 和 Playwright 的中心地位 |
| UI 还原从主观判断转为量化校对 | 多次出现截图对照、DOM 检查、computed style、像素 diff | 肉眼判断不足以支撑高精度复刻 | 项目建立了视觉比对脚本和 artifact 输出 | 后续 UI 改动应继续走自动化审计 |
| 交互审计沉淀为规格 | `restore-spec.md` 和 current/app-current 审计文档记录了首页、搜索、歌单、播放器、设置、登录等场景 | 项目已经把探索行为结构化 | 形成“参考站采集 -> 本地复现 -> 差异修复”的闭环 | 最值得打包成 AI skill |
| API 逆向与代理成为基础设施 | `src/api/freemusic.ts` 封装真实接口，`scripts/api-proxy.mjs` 处理本地代理 | 数据源不是 mock，而是参考站真实 API | 真实接口、资源归一化和请求路径成为稳定边界 | 功能开发必须优先保护 API contract |
| 播放器成为最高风险核心 | 底栏、队列、歌词、全屏、黑胶、唱针、音量、循环模式反复修正 | 播放器跨 UI、状态、音频和持久化 | `player.ts` 与 `playerSettings.ts` 是共享行为中心 | 每次改动都需要浏览器行为验证 |
| 左侧业务页补齐推动应用框架成型 | 推荐、排行榜、最近播放、本地音乐、我喜欢的音乐逐步完成 | 项目从单首页变成多 scene 应用 | `app.ts` 负责 scene 切换，多个 panel 复用列表和空态逻辑 | 后续适合按页面 checklist 迭代 |
| Skill 化意识已经出现 | `.codex/skills/dream.md` 要求从近期重复工作中提炼 skill | 项目本身已经暴露重复高价值流程 | 高置信度候选是“参考站高精度复刻审计 skill” | 可显著降低后续 UI/交互回归成本 |

## 开发阶段复盘

| 阶段 | 时间范围 | 主要目标 | 关键产物 | AI Skills 视角 |
|---|---|---|---|---|
| 1. 初始搭建与目标纠偏 | 2026-06-03 | 从 0 建立 Vue/Vite/Pinia 项目，并从“播放器”纠偏为参考站复刻 | `src/main.ts`、`src/App.vue`、`package.json`、基础 API 封装 | 需要 `brainstorming` 明确目标边界，避免实现成普通播放器 |
| 2. 参考站 sources 与本地代理 | 2026-06-03 到 2026-06-04 | 解决参考站静态包、本地打开空白和真实接口访问问题 | `ios.25pan.com/`、`scripts/api-proxy.mjs`、Vite proxy 配置 | 需要 systematic debugging：先定位路由/API 问题，再改实现 |
| 3. 首页视觉还原 | 2026-06-04 | 侧栏、顶栏、搜索、轮播、歌单网格、底栏逐步贴近参考站 | `HomePanel.vue`、`SidebarNav.vue`、`TopToolbar.vue`、`base.css`、`catalog.css` | `ui-ux-pro-max` 适合做视觉规则约束，但最终仍要靠截图和 DOM 校验 |
| 4. 审计脚本工程化 | 2026-06-04 到 2026-06-05 | 把手工点站变为可重复的 Playwright 审计 | `scripts/audit-site-interactions.mjs`、`scripts/visual-check.mjs`、`docs/site-interaction-audit/` | 这是项目最明确的 skill 化原型：输入 URL，输出截图、JSON、Markdown、失败项 |
| 5. 搜索、歌单、左侧业务页补齐 | 2026-06-05 | 搜索建议/结果、歌单详情、推荐/排行/最近/本地/喜欢页对齐参考站 | `SearchPanel.vue`、`PlaylistDetail.vue`、`LibraryPanel.vue`、`catalog.ts`、`library.ts` | 适合用页面复刻 checklist：文案、按钮、空态、数据请求、hover、列表结构逐项验收 |
| 6. 播放器专项还原 | 2026-06-05 到 2026-06-06 | 底栏、音量、队列、歌词、全屏播放器、黑胶和唱针动效 | `PlayerBar.vue`、`FullPlayer.vue`、`LyricsPanel.vue`、`player.ts`、`playerSettings.ts`、`player.css` | 需要 systematic debugging + verification-before-completion，不能只改样式 |
| 7. 主题、细节与持久化收口 | 2026-06-06 | 浅色主题、sidebar 尺寸、播放队列持久化、首页无限滚动、歌单详情行交互 | `reference-overrides.css`、`catalog.ts`、`HomePanel.vue`、`README.md` | 进入回归防护阶段：每个小改动都可能破坏高精度还原 |

## 结论对比表

| 主题 | 结论 | 依据 | 风险/边界 |
|---|---|---|---|
| 项目性质 | 这是参考站高精度复刻项目，不是通用音乐播放器项目 | README 明确要求优先复刻参考站布局、动效、hover 和播放交互 | 后续新功能不能偏离参考站行为太远 |
| AI 协作模式 | 最有效模式是“观察 -> 规格化 -> 实现 -> 浏览器验证 -> 差异修复” | `restore-spec.md`、审计脚本、artifacts 和会话摘要都指向该闭环 | 若跳过观察或验证，容易反复返工 |
| 最核心 skill | 应沉淀“参考站高精度复刻审计 skill” | 审计脚本已经能自动点击、截图、记录 API、生成 Markdown | skill 应聚焦流程，不要泛化成普通 UI 设计指南 |
| 现有 `ui-ux-pro-max` | 它适合做 UI/UX 规则辅助，但不是替代参考站对照的最终依据 | 项目内已安装 `.codex/skills/ui-ux-pro-max`，会话中多次用于 UI 还原 | 高精度复刻必须以目标站截图和 DOM 为准 |
| 验证资产 | Playwright + pixelmatch 已经是事实质量门禁 | `visual:check`、`visual:player`、`visual:full-player`、`audit-site-interactions` | 脚本覆盖的是关键路径，不等于完整 E2E 测试 |
| 代码风险中心 | 播放器状态、歌单 catalog、样式覆盖层是最高风险区 | `player.ts`、`catalog.ts`、`reference-overrides.css` 行数和职责都较重 | 后续改动应优先补针对性验证 |
| 文档价值 | 项目文档不只是说明书，而是开发约束与防回归清单 | README 已写入运行、构建、验证、开发约定 | 后续应保持 README 和审计规格同步更新 |

## 关键结论

1. 这个项目的真实开发历史是一条不断纠偏的 AI 协作链：从“做一个播放器”逐步收敛到“对照真实站点做高精度复刻”。
2. 项目最有价值的工程资产不是某个组件，而是 `docs/site-interaction-audit/` 与 `scripts/*.mjs` 共同形成的可重复审计流程。
3. `ui-ux-pro-max` 在这个项目中更像设计判断辅助层，不能替代目标站的 DOM、截图、API 与 computed style 证据。
4. 播放器模块是后续最容易产生回归的区域，因为它同时牵涉音频、状态持久化、歌词、队列、全屏和 hover 交互。
5. 如果要从本项目提炼 AI skill，优先级最高的是“参考站高精度复刻审计”，其次才是“播放器交互回归检查”和“页面复刻 checklist”。

## 必要实现位置

| 位置 | 逻辑/作用 | 为什么关键 |
|---|---|---|
| `src/api/freemusic.ts` | 封装 `/api/v1/freemusic` 下的搜索、歌单、播放、歌词、排行等接口，并归一化资源域名 | 它是复用参考站真实数据的入口，决定项目不是静态 mock |
| `src/stores/catalog.ts` | 管理首页歌单、搜索、排行、歌单详情、分页和加载更多 | 它串联首页、搜索、歌单详情和左侧业务页，是业务数据中心 |
| `src/stores/player.ts` | 管理 Audio 实例、播放队列、当前歌曲、进度、歌词和持久化 | 它是播放器交互能否真实工作的核心 |
| `src/stores/playerSettings.ts` | 管理音量、播放模式、音质、歌词、全屏播放器类型、悬浮歌词位置等偏好 | 它支撑设置面板、底栏按钮和全屏播放器之间的状态一致性 |
| `src/components/HomePanel.vue` | 实现首页分类、轮播、歌单卡片、更多分类、无限滚动和播放歌单 | 它是参考站首屏复刻的主要承载组件 |
| `src/components/PlayerBar.vue` | 实现底部播放器、队列、音质、歌词、音量等操作 | 它是用户最频繁交互的区域，细节差异最多 |
| `src/components/FullPlayer.vue` | 实现全屏播放器、封面/黑胶/歌词模式和控制按钮显隐 | 它承载最高复杂度的视觉与动效还原 |
| `src/styles/reference-overrides.css` | 放置大量面向参考站的样式覆盖 | 它是快速对齐视觉差异的主要位置，但也最容易积累技术债 |
| `scripts/audit-site-interactions.mjs` | 自动打开参考站或本地站，执行用户路径、截图、记录 API 和失败项 | 它是“交互观察”自动化的核心 |
| `scripts/visual-check.mjs` | 对参考站和本地应用做截图、像素 diff、关键 selector 样式对比 | 它把视觉还原从主观判断变成可重复证据 |

## AI Skills 复盘

| Skill/流程 | 在本项目中的价值 | 适用场景 | 改进建议 |
|---|---|---|---|
| `brainstorming` | 帮助目标从宽泛播放器收敛到参考站复刻 | 新页面、新交互、新复杂功能之前 | 轻量化使用，避免每个微调都进入重流程 |
| `writing-plans` | 适合左侧多页面、播放器全屏模式这类多步骤改动 | 跨组件、跨状态、跨页面任务 | 计划应包含参考站观察和验证方式 |
| `systematic-debugging` | 对空白页、播放器按钮无效、歌词不显示、分页不加载等问题有价值 | 有明确 bug 或行为偏差时 | 必须先复现和定位，不直接猜样式或状态 |
| `ui-ux-pro-max` | 提供 UI/UX 判断框架和设计约束 | UI 差异分析、布局和控件选择 | 在本项目中应降级为辅助，最终依据是参考站证据 |
| `verification-before-completion` | 防止“改完但没跑浏览器”的假完成 | 所有行为或视觉改动后 | 应把 `pnpm build`、专项视觉脚本、手写 Playwright 探针组合使用 |
| `research-note-wrap` | 适合把这类跨会话历史沉淀成可复盘文档 | 项目复盘、调研结论、架构判断 | 当前文档即按该类结构输出 |

## 值得沉淀的新 Skill 候选

| 候选 Skill | 推荐形式 | 触发信号 | 稳定输入 | 标准输出 | 置信度 |
|---|---|---|---|---|---|
| 参考站高精度复刻审计 | 新建 skill | 用户要求“对照某网站高精度还原”“截图/DOM/交互都要复刻” | 参考站 URL、本地 URL、目标场景列表 | 截图、DOM/样式观察、API 记录、差异清单、修复优先级 | 高 |
| 播放器交互回归检查 | 新建 skill 或脚本化 checklist | 修改底栏、队列、歌词、全屏、音量、播放模式 | 本地 URL、可播放歌曲或歌单 | 播放、暂停、队列、音量、歌词、全屏模式验证结果 | 中高 |
| 页面复刻验收 checklist | 扩展现有 `ui-ux-pro-max` 或新建轻量 skill | 新增参考站页面或左侧业务页 | 页面名称、参考截图、目标 DOM | 文案/按钮/空态/API/hover/响应式检查表 | 中 |
| 视觉 diff 收口流程 | 扩展现有脚本说明 | 多轮 UI 微调后仍不确定差异 | ref/app 截图、selector 清单 | diff ratio、关键样式差异、下一轮修复建议 | 中 |

## 建议的新 Skill 草案

### 参考站高精度复刻审计

触发信号：

- 用户要求“高精度还原”“照着某网站复刻”“差异太大”“自己打开网站对照”。
- 任务涉及真实网站 UI、交互、DOM、API 或 hover/点击行为。

流程：

1. 明确参考站 URL、本地 URL、目标场景和验收重点。
2. 用 Playwright 打开参考站，按用户路径截图并记录 DOM、computed style、API 请求。
3. 用相同路径打开本地应用，生成同名截图和 JSON 观察记录。
4. 对比布局、文案、控件、hover、点击、空态、接口请求和视觉 diff。
5. 输出优先级排序的差异清单。
6. 修改后运行定向验证，至少包含截图或浏览器行为证据。
7. 把稳定发现写回 `docs/site-interaction-audit/` 或项目 README 的开发约定。

停止条件：

- 关键用户路径截图、DOM 结构、交互行为和接口请求已对齐到可接受范围。
- 或明确记录无法还原的外部依赖、权限、账号状态、浏览器限制。

## 后续建议

| 项目 | 说明 |
|---|---|
| 保留审计资产 | `docs/site-interaction-audit/` 和 `artifacts/` 是项目历史与回归依据，不应随意清理 |
| 补充脚本文档 | 可以在 README 中进一步说明每个视觉脚本对应的验收场景 |
| 控制样式覆盖债务 | `reference-overrides.css` 已较重，后续应避免无限追加无结构覆盖 |
| 强化播放器回归 | 播放器相关改动建议固定跑 `visual:player`、`visual:full-player` 和至少一个真实播放探针 |
| 提炼项目专属 skill | 优先从“参考站高精度复刻审计”开始，复用现有 Playwright 脚本，不从零发明流程 |
