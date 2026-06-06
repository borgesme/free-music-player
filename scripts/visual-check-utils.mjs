import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";

export function parseArgs(args) {
  const parsed = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--") continue;
    if (arg === "--help" || arg === "-h") parsed.help = true;
    else if (arg === "--no-start") parsed.noStart = true;
    else if (arg.startsWith("--")) parsed[arg.slice(2)] = args[index + 1];
  }
  return parsed;
}

export function parseViewports(value) {
  return value.split(",").map((item) => {
    const [width, height] = item.split("x").map(Number);
    return { width, height, name: `${width}x${height}` };
  });
}

export function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium-browser",
    "/usr/bin/chromium",
  ].filter(Boolean);
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error("No Chrome executable found. Set CHROME_PATH or install Chrome/Edge.");
  return found;
}

export function commandName(name) {
  return process.platform === "win32" ? `${name}.cmd` : name;
}

export async function startStaticServer(port, baseDir) {
  if (await isServing(port)) return null;
  const server = createServer((request, response) => {
    const url = new URL(request.url || "/", `http://127.0.0.1:${port}`);
    const path = resolveStaticPath(baseDir, decodeURIComponent(url.pathname));
    if (!path || !existsSync(path)) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }
    response.writeHead(200, { "Content-Type": contentType(path) });
    response.end(readFileSync(path));
  });
  await new Promise((resolveListen) => server.listen(port, "127.0.0.1", resolveListen));
  return server;
}

async function isServing(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/ios.25pan.com/music.html`);
    return response.ok;
  } catch {
    return false;
  }
}

function resolveStaticPath(baseDir, pathname) {
  if (pathname.startsWith("/assets/")) return safeJoin(baseDir, `/ios.25pan.com${pathname}`);
  if (pathname.startsWith("/icons/") || pathname.startsWith("/api/uploads/")) return safeJoin(baseDir, `/ios.25pan.com${pathname}`);
  return safeJoin(baseDir, pathname);
}

export function startProcess(label, command, args, rootDir, env = {}) {
  const child = spawn(command, args, {
    cwd: rootDir,
    env: { ...process.env, ...env },
    shell: process.platform === "win32",
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => process.stdout.write(`[${label}] ${chunk}`));
  child.stderr.on("data", (chunk) => process.stderr.write(`[${label}] ${chunk}`));
  return child;
}

export async function waitForUrl(url) {
  const deadline = Date.now() + 45_000;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 500));
  }
  throw lastError || new Error(`Timeout waiting for ${url}`);
}

export async function stopAll(children, server) {
  await Promise.all(children.map((child) => killProcessTree(child)));
  if (server) {
    server.closeAllConnections?.();
    server.closeIdleConnections?.();
    await Promise.race([
      new Promise((resolveClose) => server.close(resolveClose)),
      new Promise((resolveTimeout) => setTimeout(resolveTimeout, 1500)),
    ]);
  }
}

async function killProcessTree(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === "win32") {
    await new Promise((resolveKill) => {
      const killer = spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
      killer.on("close", resolveKill);
      killer.on("error", resolveKill);
    });
    return;
  }
  child.kill("SIGTERM");
}

export function relativePath(rootDir, path) {
  return path.replace(`${rootDir}\\`, "").replace(`${rootDir}/`, "").replace(/\\/g, "/");
}

function safeJoin(baseDir, pathname) {
  const resolved = resolve(baseDir, pathname.replace(/^\/+/, ""));
  return resolved.startsWith(baseDir) ? resolved : null;
}

function contentType(path) {
  return {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon",
  }[extname(path).toLowerCase()] || "application/octet-stream";
}
