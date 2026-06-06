import { createServer } from "node:http";
import { Readable } from "node:stream";

const port = Number(process.env.PROXY_PORT || process.argv[2] || 5173);
const targetOrigin = (process.env.PROXY_TARGET || "https://ios.25pan.com").replace(/\/+$/, "");
const proxyPrefixes = ["/api/", "/uploads/", "/favicon.ico"];

const server = createServer(async (request, response) => {
  setCorsHeaders(request, response);

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  const requestUrl = new URL(request.url || "/", `http://${request.headers.host || "127.0.0.1"}`);
  if (!proxyPrefixes.some((prefix) => requestUrl.pathname.startsWith(prefix))) {
    sendJson(response, 404, { code: 404, message: "Only API requests are proxied" });
    return;
  }

  const upstreamUrl = `${targetOrigin}${requestUrl.pathname}${requestUrl.search}`;

  try {
    const upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers: buildUpstreamHeaders(request),
      body: hasBody(request) ? Readable.toWeb(request) : undefined,
      duplex: hasBody(request) ? "half" : undefined,
      redirect: "manual",
    });

    response.writeHead(upstream.status, buildDownstreamHeaders(upstream.headers));
    if (upstream.body) Readable.fromWeb(upstream.body).pipe(response);
    else response.end();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Proxy request failed";
    sendJson(response, 502, { code: 502, message, target: upstreamUrl });
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`API proxy listening on http://127.0.0.1:${port}`);
  console.log(`Forwarding ${proxyPrefixes.join(", ")} -> ${targetOrigin}`);
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`API proxy port ${port} is already in use.`);
    process.exit(0);
  }
  throw error;
});

function setCorsHeaders(request, response) {
  const origin = request.headers.origin;
  response.setHeader("Access-Control-Allow-Origin", origin || "http://127.0.0.1:5500");
  response.setHeader("Access-Control-Allow-Credentials", "true");
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  response.setHeader(
    "Access-Control-Allow-Headers",
    request.headers["access-control-request-headers"] || "Content-Type, Authorization, X-Requested-With",
  );
  response.setHeader("Access-Control-Expose-Headers", "Content-Disposition, Content-Length, Content-Type, Set-Cookie");
  response.setHeader("Vary", "Origin");
}

function buildUpstreamHeaders(request) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    if (!value || shouldSkipRequestHeader(name)) continue;
    if (Array.isArray(value)) value.forEach((item) => headers.append(name, item));
    else headers.set(name, value);
  }
  headers.set("host", new URL(targetOrigin).host);
  headers.set("origin", targetOrigin);
  headers.set("referer", `${targetOrigin}/music`);
  return headers;
}

function buildDownstreamHeaders(upstreamHeaders) {
  const headers = {};
  upstreamHeaders.forEach((value, name) => {
    if (shouldSkipResponseHeader(name)) return;
    if (name.toLowerCase() === "set-cookie") headers[name] = rewriteCookies(value);
    else headers[name] = value;
  });
  return headers;
}

function hasBody(request) {
  return !["GET", "HEAD"].includes(request.method || "GET");
}

function shouldSkipRequestHeader(name) {
  return ["host", "connection", "content-length", "origin", "referer"].includes(name.toLowerCase());
}

function shouldSkipResponseHeader(name) {
  return ["connection", "content-encoding", "content-length", "transfer-encoding"].includes(name.toLowerCase());
}

function rewriteCookies(value) {
  return value
    .replace(/;\s*Domain=[^;]+/gi, "")
    .replace(/;\s*Secure/gi, "")
    .replace(/;\s*SameSite=None/gi, "; SameSite=Lax");
}

function sendJson(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}
