import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import {
  commandName,
  findChrome,
  parseArgs,
  relativePath as makeRelativePath,
  startProcess,
  startStaticServer,
  stopAll,
  waitForUrl,
} from "./visual-check-utils.mjs";

const rootDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const options = parseArgs(process.argv.slice(2));
const artifactDir = resolve(rootDir, options.out || "artifacts/full-player");
const refUrl = options.ref || "http://127.0.0.1:5510/ios.25pan.com/music.html";
const appUrl = options.app || "http://127.0.0.1:5174/";
const refPort = new URL(refUrl).port || "5510";
const proxyUrl = "http://127.0.0.1:5173/api/v1/freemusic/search/hot";
const results = [];
const processes = [];
let staticServer;

mkdirSync(artifactDir, { recursive: true });

try {
  if (!options.noStart) {
    staticServer = await startStaticServer(Number(refPort), rootDir);
    if (!(await isUrlOk(proxyUrl))) {
      processes.push(startProcess("proxy", commandName("node"), ["scripts/api-proxy.mjs"], rootDir));
    }
    if (!(await isUrlOk(appUrl))) {
      processes.push(startProcess("app", commandName("pnpm"), ["exec", "vite", "--host", "127.0.0.1", "--port", "5174", "--strictPort"], rootDir));
    }
  }
  await waitForUrl(proxyUrl);
  await waitForUrl(refUrl);
  await waitForUrl(appUrl);
  const browser = await chromium.launch({ executablePath: options.chrome || findChrome(), headless: true, args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"] });
  try {
    await checkTarget(browser, "ref", refUrl, true);
    await checkTarget(browser, "app", appUrl, false);
  } finally {
    await browser.close();
  }
} finally {
  await stopAll(processes, staticServer);
}

writeFileSync(join(artifactDir, "report.json"), `${JSON.stringify({ createdAt: new Date().toISOString(), results }, null, 2)}\n`);
console.log(`Report written to ${makeRelativePath(rootDir, join(artifactDir, "report.json"))}`);

async function checkTarget(browser, label, url, isRef) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const failures = [];
  try {
    if (isRef) await installReferenceProxy(page);
    await page.addInitScript(() => {
      localStorage.setItem("theme", "dark");
      localStorage.setItem("fm:lyricVisible", "true");
    });
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page.waitForSelector(".fm-search-bar input", { timeout: 25_000 });
    await playFirstSong(page);
    await clickCover(page);
    await page.waitForTimeout(1200);
    const screenshot = join(artifactDir, `${label}-full-player.png`);
    await page.screenshot({ path: screenshot, fullPage: false });
    results.push({
      label,
      screenshot: makeRelativePath(rootDir, screenshot),
      failures,
      fullPlayer: await collectFullPlayer(page),
    });
  } catch (error) {
    failures.push(error instanceof Error ? error.message : String(error));
    const screenshot = join(artifactDir, `${label}-failed.png`);
    await page.screenshot({ path: screenshot, fullPage: false }).catch(() => {});
    results.push({ label, screenshot: makeRelativePath(rootDir, screenshot), failures, fullPlayer: null });
  } finally {
    await page.close();
  }
}

async function playFirstSong(page) {
  const input = page.locator(".fm-search-bar input");
  await input.fill("晴天");
  const submit = page.locator(".fm-sd-enter-hint").first();
  if (await submit.count()) await submit.click();
  else await input.press("Enter");
  await page.waitForSelector(".sl-row", { timeout: 20_000 });
  await page.locator(".sl-row").first().click();
  await page.waitForSelector(".player-bar, .fm-player-bar", { timeout: 20_000 });
  await page.waitForTimeout(1400);
}

async function clickCover(page) {
  const cover = page.locator(".player-cover, .fm-player-cover").first();
  await cover.click({ timeout: 8000 });
}

async function collectFullPlayer(page) {
  return page.evaluate(() => {
    const candidates = Array.from(document.querySelectorAll(".full-player, .fp-shell, .fp-bg, [class^='fp-'], [class*=' fp-'], .fm-full-player"));
    return candidates.slice(0, 80).map((node) => {
      const rect = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      return {
        tag: node.tagName,
        cls: node.className?.toString() || "",
        text: node.textContent?.replace(/\s+/g, " ").trim().slice(0, 260) || "",
        rect: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) },
        display: style.display,
        position: style.position,
        zIndex: style.zIndex,
      };
    });
  });
}

async function installReferenceProxy(page) {
  await page.route("http://127.0.0.1:5173/**", async (route) => {
    const requestUrl = new URL(route.request().url());
    const upstream = `https://ios.25pan.com${requestUrl.pathname}${requestUrl.search}`;
    const response = await fetch(upstream, { headers: { referer: "https://ios.25pan.com/music" } });
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers.entries()), body: Buffer.from(await response.arrayBuffer()) });
  });
}

async function isUrlOk(url) {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}
