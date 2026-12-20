import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer, WebSocket } from "ws";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "public");
const PORT = Number(process.env.PORT || 10000);
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const sessions = new Map();
const requestBuckets = new Map();
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("base64url");
}
function makeCode() {
  const bytes = crypto.randomBytes(8);
  let code = "";
  for (const byte of bytes) code += ALPHABET[byte % ALPHABET.length];
  return code;
}
function json(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  res.end(body);
}
function getIp(req) {
  return (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown")
    .toString().split(",")[0].trim();
}
function rateLimited(req, bucket, limit, windowMs) {
  const key = bucket + ":" + getIp(req);
  const now = Date.now();
  const recent = (requestBuckets.get(key) || []).filter(t => now - t < windowMs);
  recent.push(now);
  requestBuckets.set(key, recent);
  return recent.length > limit;
}
async function readJson(req, max = 2048) {
  let data = "";
  for await (const chunk of req) {
    data += chunk;
    if (data.length > max) throw new Error("body_too_large");
  }
  return JSON.parse(data || "{}");
}
function cleanup() {
  const now = Date.now();
  for (const [code, session] of sessions) {
    if (session.expiresAt <= now) {
      try { session.controller?.close(4001, "Session expired"); } catch {}
      try { session.bridge?.close(4001, "Session expired"); } catch {}
      sessions.delete(code);
    }
  }
  for (const [key, values] of requestBuckets) {
    const fresh = values.filter(t => now - t < 10 * 60 * 1000);
    if (fresh.length) requestBuckets.set(key, fresh);
    else requestBuckets.delete(key);
  }
}
setInterval(cleanup, 60_000).unref();

function findSessionByToken(role, token) {
  if (typeof token !== "string" || token.length < 30 || token.length > 100) return null;
  for (const session of sessions.values()) {
    const candidate = role === "controller" ? session.controllerToken : session.bridgeToken;
    if (!candidate || candidate.length !== token.length) continue;
    if (crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(token))) return session;
  }
  return null;
}
function allowedOrigin(origin) {
  if (!origin) return false;
  try {
    const url = new URL(origin);
    return url.protocol === "https:" &&
      (url.hostname === "phonelink-bridge.onrender.com" ||
       url.hostname.endsWith(".phonelink-bridge.onrender.com"));
  } catch {
    return false;
  }
}
function safeInput(value) {
  if (!value || typeof value !== "object" || value.type !== "input") return null;
  const allowedKeys = new Set(["w","a","s","d","space","shift","e"]);
  const allowedButtons = new Set(["a","b","x","y","lb","rb","lt","rt"]);
  const keys = Array.isArray(value.keys)
    ? [...new Set(value.keys.filter(k => allowedKeys.has(k)))].slice(0, 7)
    : [];
  const buttons = Array.isArray(value.buttons)
    ? [...new Set(value.buttons.filter(k => allowedButtons.has(k)))].slice(0, 8)
    : [];
  const dx = Number.isFinite(value.dx) ? Math.max(-120, Math.min(120, Math.round(value.dx))) : 0;
  const dy = Number.isFinite(value.dy) ? Math.max(-120, Math.min(120, Math.round(value.dy))) : 0;
  return { type:"input", keys, buttons, dx, dy, at:Date.now() };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  if (req.method === "GET" && url.pathname === "/healthz") {
    return json(res, 200, { ok:true, service:"PhoneLink Bridge", activeSessions:sessions.size });
  }
  if (req.method === "GET" && url.pathname === "/api/info") {
    return json(res, 200, {
      name:"PhoneLink Bridge",
      version:"0.1.0",
      purpose:"Low-bandwidth remote input relay",
      videoTransport:"Use an existing screen-share session such as Meet separately",
      sessionTtlSeconds:SESSION_TTL_MS / 1000,
      hardware:"ESP32-S3 BLE gamepad bridge required"
    });
  }
  if (req.method === "POST" && url.pathname === "/api/sessions") {
    if (!allowedOrigin(req.headers.origin)) return json(res, 403, { error:"origin_not_allowed" });
    if (rateLimited(req, "create", 8, 10 * 60 * 1000)) return json(res, 429, { error:"rate_limited" });
    let body;
    try { body = await readJson(req); } catch { return json(res, 400, { error:"invalid_json" }); }
    const label = typeof body.label === "string" ? body.label.slice(0, 32) : "PC";
    let code;
    do { code = makeCode(); } while (sessions.has(code));
    const session = {
      code,
      label,
      controllerToken: randomToken(),
      bridgeToken: null,
      controller: null,
      bridge: null,
      expiresAt: Date.now() + SESSION_TTL_MS,
      createdAt: Date.now()
    };
    sessions.set(code, session);
    return json(res, 201, {
      code,
      controllerToken: session.controllerToken,
      expiresAt: session.expiresAt,
      pairingInstructions:"Enter this one-time code in the PhoneLink Bridge setup portal."
    });
  }
  if (req.method === "POST" && url.pathname === "/api/pair") {
    if (rateLimited(req, "pair", 12, 10 * 60 * 1000)) return json(res, 429, { error:"rate_limited" });
    let body;
    try { body = await readJson(req); } catch { return json(res, 400, { error:"invalid_json" }); }
    const code = typeof body.code === "string" ? body.code.toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
    const session = sessions.get(code);
    if (!session || session.expiresAt <= Date.now()) return json(res, 404, { error:"pair_code_invalid_or_expired" });
    if (session.bridgeToken) return json(res, 409, { error:"already_paired" });
    session.bridgeToken = randomToken();
    session.deviceName = typeof body.deviceName === "string" ? body.deviceName.slice(0, 32) : "PhoneLink Bridge";
    return json(res, 200, { bridgeToken:session.bridgeToken, expiresAt:session.expiresAt });
  }
  if (req.method === "GET" && url.pathname === "/") {
    res.writeHead(200, {
      "content-type":"text/html; charset=utf-8",
      "cache-control":"no-cache",
      "x-content-type-options":"nosniff",
      "referrer-policy":"no-referrer",
      "permissions-policy":"camera=(), microphone=(), geolocation=()",
      "content-security-policy":"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' wss: https:; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'"
    });
    return fs.createReadStream(path.join(publicDir, "index.html")).pipe(res);
  }
  if (req.method === "GET" && url.pathname.startsWith("/")) {
    const file = path.resolve(publicDir, "." + decodeURIComponent(url.pathname));
    if (!file.startsWith(publicDir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      return json(res, 404, { error:"not_found" });
    }
    const type = file.endsWith(".js") ? "text/javascript" : file.endsWith(".css") ? "text/css" : "application/octet-stream";
    res.writeHead(200, { "content-type":type, "cache-control":"public, max-age=300", "x-content-type-options":"nosniff" });
    return fs.createReadStream(file).pipe(res);
  }
  return json(res, 404, { error:"not_found" });
});

const wss = new WebSocketServer({ noServer:true, maxPayload:2048 });
server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url || "/", "http://localhost");
  if (url.pathname !== "/ws") return socket.destroy();
  const role = url.searchParams.get("role");
  const token = url.searchParams.get("token");
  if (role !== "controller" && role !== "bridge") return socket.destroy();
  if (role === "controller" && !allowedOrigin(req.headers.origin)) return socket.destroy();
  const session = findSessionByToken(role, token);
  if (!session) return socket.destroy();
  wss.handleUpgrade(req, socket, head, ws => {
    ws.role = role;
    ws.session = session;
    wss.emit("connection", ws, req);
  });
});

wss.on("connection", (ws) => {
  const session = ws.session;
  if (ws.role === "controller") {
    if (session.controller && session.controller.readyState === WebSocket.OPEN) {
      session.controller.close(4002, "Controller replaced");
    }
    session.controller = ws;
    ws.send(JSON.stringify({ type:"connected", role:"controller", bridgeOnline:!!session.bridge }));
    if (session.bridge?.readyState === WebSocket.OPEN) {
      session.bridge.send(JSON.stringify({ type:"controller_online" }));
    }
    ws.on("message", raw => {
      let value;
      try { value = JSON.parse(raw.toString()); } catch { return; }
      const input = safeInput(value);
      if (input && session.bridge?.readyState === WebSocket.OPEN) {
        session.bridge.send(JSON.stringify(input));
      }
    });
    ws.on("close", () => {
      if (session.controller === ws) session.controller = null;
      if (session.bridge?.readyState === WebSocket.OPEN) {
        session.bridge.send(JSON.stringify({ type:"controller_offline" }));
      }
    });
  } else {
    if (session.bridge && session.bridge.readyState === WebSocket.OPEN) {
      session.bridge.close(4002, "Bridge replaced");
    }
    session.bridge = ws;
    ws.send(JSON.stringify({ type:"connected", role:"bridge" }));
    session.controller?.readyState === WebSocket.OPEN &&
      session.controller.send(JSON.stringify({ type:"bridge_status", online:true, deviceName:session.deviceName || "PhoneLink Bridge" }));
    ws.on("message", raw => {
      let value;
      try { value = JSON.parse(raw.toString()); } catch { return; }
      if (value?.type === "bridge_status") {
        const status = {
          type:"bridge_status",
          online:true,
          bleConnected:!!value.bleConnected,
          wifiRssi:Number.isFinite(value.wifiRssi) ? value.wifiRssi : null
        };
        if (session.controller?.readyState === WebSocket.OPEN) session.controller.send(JSON.stringify(status));
      }
    });
    ws.on("close", () => {
      if (session.bridge === ws) session.bridge = null;
      if (session.controller?.readyState === WebSocket.OPEN) {
        session.controller.send(JSON.stringify({ type:"bridge_status", online:false, bleConnected:false }));
      }
    });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`PhoneLink Bridge listening on ${PORT}`);
});
