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
  parseViewports,
  relativePath as makeRelativePath,
  startProcess,
  startStaticServer,
  stopAll,
  waitForUrl,
} from "./visual-check-utils.mjs";

const rootDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const options = parseArgs(process.argv.slice(2));
const artifactDir = resolve(rootDir, options.out || "artifacts/visual");
const refUrl = options.ref || "http://127.0.0.1:5510/ios.25pan.com/music.html";
const appUrl = options.app || "http://127.0.0.1:5174/";
const refPort = new URL(refUrl).port || "80";
const viewports = parseViewports(options.viewports || "375x812,768x1024,1024x768,1440x900");
const selectors = [".fm-sidebar", ".fm-toolbar", ".fm-search-bar", ".music-carousel", ".playlist-card", ".sl-row", ".fm-player-bar", ".fm-lyrics-panel"];
const styleProps = ["display", "position", "width", "height", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "marginTop", "marginRight", "marginBottom", "marginLeft", "gap", "fontSize", "fontWeight", "lineHeight", "color", "backgroundColor", "borderRadius", "boxShadow", "opacity", "backdropFilter"];

if (options.help) {
  printHelp();
  process.exit(0);
}

mkdirSync(artifactDir, { recursive: true });
const processes = [];
let staticServer;

try {
  if (!options.noStart) {
    staticServer = await startStaticServer(Number(refPort), rootDir);
    if (!(await isUrlOk(appUrl))) {
      processes.push(startProcess("app", commandName("pnpm"), ["exec", "vite", "--host", "127.0.0.1", "--port", "5174", "--strictPort"], rootDir));
    }
  }

  await waitForUrl(refUrl);
  await waitForUrl(appUrl);
  const browser = await chromium.launch({ executablePath: options.chrome || findChrome(), headless: true, args: chromeArgs() });

  try {
    const report = { createdAt: new Date().toISOString(), refUrl, appUrl, viewports: [] };
    for (const viewport of viewports) {
      const result = await compareViewport(browser, viewport);
      report.viewports.push(result);
      console.log(`${viewport.name}: ${result.diffPixels} diff px (${result.diffRatio}%)`);
    }
    writeFileSync(join(artifactDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    console.log(`Report written to ${relativePath(join(artifactDir, "report.json"))}`);
  } finally {
    await browser.close();
  }
} finally {
  await stopAll(processes, staticServer);
}

async function compareViewport(browser, viewport) {
  const refPage = await newPage(browser, viewport);
  const appPage = await newPage(browser, viewport);
  try {
    await Promise.all([preparePage(refPage, refUrl), preparePage(appPage, appUrl)]);
    const refPath = join(artifactDir, `ref-${viewport.name}.png`);
    const appPath = join(artifactDir, `app-${viewport.name}.png`);
    const diffPath = join(artifactDir, `diff-${viewport.name}.png`);
    await Promise.all([refPage.screenshot({ path: refPath }), appPage.screenshot({ path: appPath })]);
    return {
      name: viewport.name,
      width: viewport.width,
      height: viewport.height,
      refScreenshot: relativePath(refPath),
      appScreenshot: relativePath(appPath),
      diffScreenshot: relativePath(diffPath),
      ...diffImages(refPath, appPath, diffPath),
      styles: await compareStyles(refPage, appPage),
    };
  } finally {
    await Promise.all([refPage.close(), appPage.close()]);
  }
}

async function newPage(browser, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, colorScheme: "dark" });
  return context.newPage();
}

async function preparePage(page, url) {
  if (url.includes("127.0.0.1:5510")) await installReferenceProxy(page);
  page.on("console", (message) => console.log(`[browser:${message.type()}] ${message.text()}`));
  await page.addInitScript(() => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem("fm:lyricVisible", "true");
  });
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await page.waitForSelector(".music-carousel", { timeout: 20_000 }).catch(() => {});
  await page.waitForSelector(".playlist-card", { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(Number(options.settle || 1200));
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
    document.querySelector(".fm-content")?.scrollTo(0, 0);
  });
}

async function installReferenceProxy(page) {
  await page.route("http://127.0.0.1:5173/**", async (route) => {
    const request = route.request();
    const origin = request.headers().origin || "http://127.0.0.1:5510";
    const requestUrl = new URL(request.url());
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders(origin) });
      return;
    }
    try {
      const upstream = await fetch(`https://ios.25pan.com${requestUrl.pathname}${requestUrl.search}`, {
        method: request.method(),
        headers: upstreamHeaders(request),
        body: request.postDataBuffer(),
        redirect: "manual",
      });
      const body = Buffer.from(await upstream.arrayBuffer());
      await route.fulfill({ status: upstream.status, headers: responseHeaders(upstream.headers, origin), body });
    } catch (error) {
      await route.fulfill({ status: 502, headers: corsHeaders(origin), body: String(error) });
    }
  });
}

function upstreamHeaders(request) {
  const headers = { ...request.headers(), host: "ios.25pan.com", origin: "https://ios.25pan.com", referer: "https://ios.25pan.com/music" };
  delete headers["content-length"];
  return headers;
}

function responseHeaders(headers, origin) {
  const output = corsHeaders(origin);
  headers.forEach((value, name) => {
    if (!["content-length", "content-encoding", "transfer-encoding", "connection"].includes(name.toLowerCase())) output[name] = value;
  });
  return output;
}

function corsHeaders(origin) {
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "Content-Type, Authorization, X-Requested-With",
  };
}

function diffImages(refPath, appPath, diffPath) {
  const ref = PNG.sync.read(readFileSync(refPath));
  const app = PNG.sync.read(readFileSync(appPath));
  const width = Math.min(ref.width, app.width);
  const height = Math.min(ref.height, app.height);
  const refCropped = cropPng(ref, width, height);
  const appCropped = cropPng(app, width, height);
  const diff = new PNG({ width, height });
  const diffPixels = pixelmatch(refCropped.data, appCropped.data, diff.data, width, height, { threshold: Number(options.threshold || 0.08), includeAA: false });
  writeFileSync(diffPath, PNG.sync.write(diff));
  return { comparedWidth: width, comparedHeight: height, diffPixels, diffRatio: Number(((diffPixels / (width * height)) * 100).toFixed(4)) };
}

function cropPng(source, width, height) {
  if (source.width === width && source.height === height) return source;
  const target = new PNG({ width, height });
  PNG.bitblt(source, target, 0, 0, width, height, 0, 0);
  return target;
}

async function compareStyles(refPage, appPage) {
  const [refStyles, appStyles] = await Promise.all([readStyles(refPage), readStyles(appPage)]);
  return Object.fromEntries(selectors.map((selector) => [selector, { exists: { ref: Boolean(refStyles[selector]), app: Boolean(appStyles[selector]) }, diff: diffStyle(refStyles[selector], appStyles[selector]) }]));
}

async function readStyles(page) {
  return evaluateWithRetry(page, ({ selectorList, properties }) => {
    const output = {};
    for (const selector of selectorList) {
      const element = document.querySelector(selector);
      if (!element) {
        output[selector] = null;
        continue;
      }
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      output[selector] = Object.fromEntries(properties.map((property) => [property, style[property]]));
      output[selector].rect = { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) };
    }
    return output;
  }, { selectorList: selectors, properties: styleProps });
}

async function evaluateWithRetry(page, callback, arg) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await page.evaluate(callback, arg);
    } catch (error) {
      lastError = error;
      await page.waitForLoadState("domcontentloaded").catch(() => {});
      await page.waitForTimeout(500);
    }
  }
  throw lastError;
}

async function isUrlOk(url) {
  try {
    const response = await fetch(url);
    return response.ok;
  } catch {
    return false;
  }
}

function diffStyle(refStyle, appStyle) {
  if (!refStyle || !appStyle) return { missing: true };
  return Object.fromEntries(Object.keys(refStyle).filter((key) => JSON.stringify(refStyle[key]) !== JSON.stringify(appStyle[key])).map((key) => [key, { ref: refStyle[key], app: appStyle[key] }]));
}

function chromeArgs() {
  return ["--disable-gpu", "--disable-dev-shm-usage", "--disable-crash-reporter", "--disable-breakpad", "--no-first-run", "--no-default-browser-check"];
}

function relativePath(path) {
  return makeRelativePath(rootDir, path);
}

function printHelp() {
  console.log(`Usage: pnpm visual:check [options]\n\nOptions:\n  --ref <url>          Reference URL. Default: ${refUrl}\n  --app <url>          App URL. Default: ${appUrl}\n  --out <dir>          Artifact directory. Default: artifacts/visual\n  --viewports <list>   Comma list, e.g. 375x812,1440x900\n  --threshold <num>    Pixelmatch threshold. Default: 0.08\n  --settle <ms>        Extra wait before screenshot. Default: 1200\n  --chrome <path>      Chrome/Edge executable path\n  --no-start           Do not auto-start proxy/static/Vite servers\n`);
}
