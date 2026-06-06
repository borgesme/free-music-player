import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { commandName, findChrome, parseArgs, relativePath as makeRelativePath, startProcess, stopAll, waitForUrl } from "./visual-check-utils.mjs";

const rootDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const options = parseArgs(process.argv.slice(2));
const targetUrl = options.url || "https://ios.25pan.com/music";
const artifactDir = resolve(rootDir, options.out || "docs/site-interaction-audit/current");
const screenshotDir = join(artifactDir, "screenshots");
const proxyUrl = "http://127.0.0.1:5173/api/v1/freemusic/search/hot";
const processes = [];
const events = [];
const observations = [];
const failures = [];

mkdirSync(screenshotDir, { recursive: true });

if (!options.noStart && targetUrl.startsWith("http://127.0.0.1:5174")) {
  if (!(await isUrlOk(proxyUrl))) processes.push(startProcess("proxy", commandName("node"), ["scripts/api-proxy.mjs"], rootDir));
  if (!(await isUrlOk(targetUrl))) processes.push(startProcess("app", commandName("pnpm"), ["exec", "vite", "--host", "127.0.0.1", "--port", "5174", "--strictPort"], rootDir));
  await waitForUrl(proxyUrl);
  await waitForUrl(targetUrl);
}

const browser = await chromium.launch({
  executablePath: options.chrome || findChrome(),
  headless: options.headful !== "true",
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
});

try {
  const context = await browser.newContext({
    viewport: parseViewport(options.viewport || "1440x900"),
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  const page = await context.newPage();
  await preparePage(page);
  await capture(page, "01-initial-home");
  await runStep("sidebar-collapse", () => clickAny(page, [".fm-sidebar-toggle", "button[aria-label='侧边栏']"]));
  await capture(page, "01b-sidebar-collapsed");
  await runStep("sidebar-expand", () => clickAny(page, [".fm-sidebar-toggle", "button[aria-label='侧边栏']"]));
  await runStep("carousel-hover-arrows", () => page.locator(".music-carousel").hover());
  await capture(page, "02-carousel-hover-arrows");
  await runStep("carousel-next", () => clickAny(page, [".carousel-arrow--right", "button[aria-label='下一张']"]));
  await capture(page, "03-carousel-next");
  await runStep("more-tags-open", () => clickAny(page, ["button.tag-more", "button:has-text('更多')"]));
  await capture(page, "04-more-tags-open");
  await runStep("more-tag-game", () => clickText(page, [".tag-more-item", "button"], "游戏"));
  await capture(page, "05-more-tag-game");
  await runStep("order-hot", () => clickText(page, [".sub-tag-bar .sub-tag", ".sub-tag-bar button", "button"], "最热"));
  await capture(page, "06-order-hot");
  await runStep("search-focus", async () => {
    await page.locator(".fm-search-bar input").focus();
    await page.waitForTimeout(500);
  });
  await capture(page, "07-search-focus-suggest");
  await runStep("search-song", async () => {
    const input = page.locator(".fm-search-bar input");
    await input.fill("阴天");
    const submit = page.locator(".fm-sd-enter-hint").first();
    if (await submit.count()) await submit.click();
    else await input.press("Enter");
    await page.waitForSelector(".sl-row, .search-loading", { timeout: 12_000 }).catch(() => {});
    await page.waitForTimeout(1400);
  });
  await capture(page, "08-search-song-results");
  await runStep("search-playlist-tab", () => clickText(page, [".search-type-tab", "button"], "歌单"));
  await capture(page, "09-search-playlist-results");
  await runStep("open-playlist", () => clickAny(page, [".search-pl-card", ".playlist-card"]));
  await capture(page, "10-playlist-detail");
  await runStep("play-first-song", () => clickAny(page, [".playlist-detail-wrap .sl-row", ".sl-row"]));
  await capture(page, "11-after-song-click-player");
  await runStep("player-queue", () => clickAria(page, ["播放列表", "队列", "列表"]));
  await capture(page, "12-player-queue");
  await runStep("sidebar-recent", () => clickText(page, [".fm-sidebar-item", "button"], "最近播放"));
  await capture(page, "13-sidebar-recent");
  await runStep("sidebar-local", () => clickText(page, [".fm-sidebar-item", "button"], "本地音乐"));
  await capture(page, "14-sidebar-local");
  await runStep("toolbar-settings", () => clickAria(page, ["设置"]));
  await capture(page, "15-toolbar-settings");
  await runStep("close-dialog", () => page.keyboard.press("Escape"));
  await runStep("toolbar-user", () => clickAria(page, ["用户", "登录", "账号"]));
  await capture(page, "16-toolbar-user-login");
  await writeArtifacts();
} finally {
  await browser.close();
  await stopAll(processes);
}

async function preparePage(page) {
  page.on("request", (request) => recordEvent("request", request.url()));
  page.on("response", (response) => recordEvent("response", response.url(), response.status()));
  page.on("console", (message) => events.push({ type: "console", level: message.type(), text: message.text() }));
  await page.addInitScript(() => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem("fm:lyricVisible", "true");
  });
  await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await page.waitForSelector(".fm-sidebar, .music-carousel", { timeout: 25_000 });
  await page.waitForTimeout(Number(options.settle || 1600));
}

async function capture(page, label) {
  await page.waitForTimeout(600);
  const path = join(screenshotDir, `${label}.png`);
  await page.screenshot({ path, fullPage: false });
  observations.push({
    label,
    url: page.url(),
    title: await page.title(),
    screenshot: makeRelativePath(rootDir, path),
    modules: await collectModules(page),
  });
}

async function collectModules(page) {
  return page.evaluate(() => {
    const texts = (selector) => Array.from(document.querySelectorAll(selector)).map((node) => node.textContent?.trim()).filter(Boolean);
    const cards = (selector, limit = 12) => Array.from(document.querySelectorAll(selector)).slice(0, limit).map(detail);
    const visible = (selector, limit = 8) => cards(selector, limit).filter((item) => item.visible);
    return {
      sidebar: texts(".fm-sidebar-item"),
      sidebarSections: texts(".fm-sidebar-section-header"),
      toolbarButtons: Array.from(document.querySelectorAll(".fm-toolbar button")).map((button) => button.getAttribute("aria-label") || button.textContent?.trim()).filter(Boolean),
      searchPlaceholder: document.querySelector(".fm-search-bar input")?.getAttribute("placeholder") || "",
      tagButtons: texts(".tag-bar .tag-btn"),
      orderButtons: texts(".sub-tag-bar .tag-btn"),
      moreMenu: visible(".tag-more-menu, .tag-more-row, .tag-more-item", 80),
      carouselCards: cards(".music-carousel-card", 10),
      carouselDots: document.querySelectorAll(".carousel-dot").length,
      playlistCards: cards(".playlist-card, .search-pl-card", 18),
      songRows: cards(".sl-row", 12),
      searchDropdown: visible(".fm-search-dropdown, .fm-search-dropdown *", 30),
      playerBar: visible(".fm-player-bar, .playlist-panel, .fm-lyrics-panel", 10),
      dialogs: visible("[class*='dialog'], [class*='settings'], [class*='login'], [class*='modal']", 20),
      bodyText: document.body.innerText.slice(0, 2200),
    };
    function detail(node) {
      const rect = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      return {
        tag: node.tagName,
        cls: node.className?.toString() || "",
        text: node.textContent?.replace(/\s+/g, " ").trim().slice(0, 220) || "",
        visible: rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity) !== 0,
        rect: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) },
      };
    }
  });
}

async function runStep(name, action) {
  try {
    await action();
    await Promise.race([waitQuiet(), new Promise((resolve) => setTimeout(resolve, 1400))]);
  } catch (error) {
    failures.push({ name, error: error instanceof Error ? error.message : String(error) });
  }
}

async function clickAny(page, selectors) {
  for (const selector of selectors) {
    const target = page.locator(selector).first();
    if (await target.count()) return target.click({ timeout: 8000 });
  }
  throw new Error(`No clickable selector: ${selectors.join(", ")}`);
}

async function clickText(page, selectors, text) {
  for (const selector of selectors) {
    const target = page.locator(selector).filter({ hasText: text }).first();
    if (await target.count()) return target.click({ timeout: 8000 });
  }
  throw new Error(`No clickable text: ${text}`);
}

async function clickAria(page, labels) {
  for (const label of labels) {
    const target = page.getByRole("button", { name: new RegExp(label) }).first();
    if (await target.count()) return target.click({ timeout: 5000 });
  }
  throw new Error(`No aria button: ${labels.join(", ")}`);
}

function recordEvent(type, url, status) {
  if (!/\/api\/|\/uploads\/|song_url|playlist|search|recommend|lyrics|qualities/.test(url)) return;
  events.push({ type, status, url });
}

function waitQuiet() {
  return new Promise((resolve) => setTimeout(resolve, 500));
}

function parseViewport(value) {
  const [width, height] = value.split("x").map(Number);
  return { width: width || 1440, height: height || 900 };
}

async function writeArtifacts() {
  const payload = { createdAt: new Date().toISOString(), targetUrl, observations, events, failures };
  const jsonPath = join(artifactDir, "site-interactions.json");
  const mdPath = join(artifactDir, "site-interactions.md");
  writeFileSync(jsonPath, `${JSON.stringify(payload, null, 2)}\n`);
  writeFileSync(mdPath, buildMarkdown(payload));
  console.log(`Wrote ${makeRelativePath(rootDir, jsonPath)}`);
  console.log(`Wrote ${makeRelativePath(rootDir, mdPath)}`);
}

function buildMarkdown(payload) {
  const lines = [`# ios.25pan.com/music 交互审计`, "", `- 目标：${payload.targetUrl}`, `- 时间：${payload.createdAt}`, `- 截图目录：${makeRelativePath(rootDir, screenshotDir)}`, ""];
  lines.push("## 交互截图索引", "");
  for (const item of payload.observations) lines.push(`- ${item.label}：${item.screenshot}`);
  lines.push("", "## 模块摘要", "");
  for (const item of payload.observations) {
    lines.push(`### ${item.label}`, "");
    lines.push(`- 侧边栏：${item.modules.sidebar.join(" / ") || "无"}`);
    lines.push(`- 顶栏按钮：${item.modules.toolbarButtons.join(" / ") || "无"}`);
    lines.push(`- 分类：${item.modules.tagButtons.join(" / ") || "无"}`);
    lines.push(`- 排序：${item.modules.orderButtons.join(" / ") || "无"}`);
    lines.push(`- 轮播卡片：${item.modules.carouselCards.length}；歌单卡片：${item.modules.playlistCards.length}；歌曲行：${item.modules.songRows.length}`);
    lines.push(`- 弹层/播放器：更多菜单 ${item.modules.moreMenu.length}，搜索下拉 ${item.modules.searchDropdown.length}，播放器 ${item.modules.playerBar.length}，弹窗 ${item.modules.dialogs.length}`);
    lines.push("");
  }
  lines.push("## 失败项", "");
  lines.push(payload.failures.length ? payload.failures.map((item) => `- ${item.name}: ${item.error.split("\n")[0]}`).join("\n") : "- 无");
  lines.push("", "## API 事件", "");
  for (const event of payload.events.slice(0, 80)) lines.push(`- ${event.type}${event.status ? ` ${event.status}` : ""}: ${event.url}`);
  return `${lines.join("\n")}\n`;
}

async function isUrlOk(url) {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}
