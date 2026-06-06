import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pixelmatch from "pixelmatch";
import { chromium } from "playwright-core";
import { PNG } from "pngjs";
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
const artifactDir = resolve(rootDir, options.out || "artifacts/player-visual");
const refUrl = options.ref || "http://127.0.0.1:5510/ios.25pan.com/music.html";
const appUrl = options.app || "http://127.0.0.1:5174/";
const refPort = new URL(refUrl).port || "5510";
const proxyUrl = "http://127.0.0.1:5173/api/v1/freemusic/search/hot";

mkdirSync(artifactDir, { recursive: true });
const processes = [];
let staticServer;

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
    const viewport = { width: 1440, height: 900 };
    const refPage = await browser.newPage({ viewport, deviceScaleFactor: 1, colorScheme: "dark" });
    const appPage = await browser.newPage({ viewport, deviceScaleFactor: 1, colorScheme: "dark" });
    await Promise.all([prepare(refPage, refUrl, true), prepare(appPage, appUrl, false)]);
    await Promise.all([playFirst(refPage), playFirst(appPage)]);
    const refPath = join(artifactDir, "ref-player.png");
    const appPath = join(artifactDir, "app-player.png");
    const diffPath = join(artifactDir, "diff-player.png");
    await Promise.all([clipPlayer(refPage, refPath), clipPlayer(appPage, appPath)]);
    const result = { createdAt: new Date().toISOString(), refUrl, appUrl, ...diffImages(refPath, appPath, diffPath) };
    writeFileSync(join(artifactDir, "report.json"), `${JSON.stringify(result, null, 2)}\n`);
    console.log(`Player diff: ${result.diffPixels} px (${result.diffRatio}%)`);
    console.log(`Report written to ${makeRelativePath(rootDir, join(artifactDir, "report.json"))}`);
    await Promise.all([refPage.close(), appPage.close()]);
  } finally {
    await browser.close();
  }
} finally {
  await stopAll(processes, staticServer);
}

async function prepare(page, url, isRef) {
  if (isRef) await installReferenceProxy(page);
  await page.addInitScript(() => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem("fm:lyricVisible", "true");
  });
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await page.waitForSelector(".fm-search-bar input", { timeout: 25_000 });
  await page.waitForTimeout(1000);
}

async function playFirst(page) {
  const input = page.locator(".fm-search-bar input");
  await input.fill("晴天");
  const submit = page.locator(".fm-sd-enter-hint").first();
  if (await submit.count()) await submit.click();
  else await input.press("Enter");
  await page.waitForSelector(".sl-row", { timeout: 20_000 });
  await page.locator(".sl-row").first().click();
  await page.waitForSelector(".player-bar, .fm-player-bar", { timeout: 20_000 });
  await page.waitForTimeout(1800);
}

async function clipPlayer(page, path) {
  const box = await page.locator(".player-bar, .fm-player-bar").first().boundingBox();
  if (!box) throw new Error("Player bar not found");
  await page.screenshot({ path, clip: { x: 0, y: Math.max(0, box.y - 8), width: 1440, height: Math.min(96, 900 - box.y + 8) } });
}

function diffImages(refPath, appPath, diffPath) {
  const ref = PNG.sync.read(readFileSync(refPath));
  const app = PNG.sync.read(readFileSync(appPath));
  const width = Math.min(ref.width, app.width);
  const height = Math.min(ref.height, app.height);
  const diff = new PNG({ width, height });
  const diffPixels = pixelmatch(ref.data, app.data, diff.data, width, height, { threshold: 0.12, includeAA: true });
  writeFileSync(diffPath, PNG.sync.write(diff));
  return {
    refScreenshot: makeRelativePath(rootDir, refPath),
    appScreenshot: makeRelativePath(rootDir, appPath),
    diffScreenshot: makeRelativePath(rootDir, diffPath),
    diffPixels,
    diffRatio: Number(((diffPixels / (width * height)) * 100).toFixed(4)),
  };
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
