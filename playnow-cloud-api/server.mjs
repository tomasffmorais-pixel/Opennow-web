import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

const DEFAULT_ORIGINS = [
  "https://playnow-cloud.onrender.com",
  "http://localhost:4173",
  "http://127.0.0.1:4173"
];
function parseOrigins(value = process.env.PLAYNOW_WEB_ORIGINS) {
  const values = (value || "").split(",").map((item) => item.trim()).filter(Boolean);
  return new Set(values.length ? values : DEFAULT_ORIGINS);
}
function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Cross-Origin-Resource-Policy": "same-site"
  });
  res.end(JSON.stringify(body));
}
export function createApp(options = {}) {
  const origins = options.allowedOrigins instanceof Set ? options.allowedOrigins : parseOrigins(options.webOrigins);
  return createServer((req, res) => {
    const origin = req.headers.origin;
    if (origin && !origins.has(origin)) {
      sendJson(res, 403, { error: "ORIGIN_NOT_ALLOWED" });
      return;
    }
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Max-Age", "600");
    }
    if (req.method === "OPTIONS") {
      res.writeHead(204, { "Cache-Control": "no-store" });
      res.end();
      return;
    }
    const pathname = new URL(req.url || "/", "http://localhost").pathname;
    if (req.method === "GET" && pathname === "/healthz") {
      sendJson(res, 200, { ok: true, service: "playnow-cloud-control-plane", mode: "control-plane-only", gpuWorkers: 0 });
      return;
    }
    if (req.method === "GET" && pathname === "/api/v1/capacity") {
      sendJson(res, 200, {
        status: "awaiting_gpu_worker", gpuWorkers: 0, activeSessions: 0, availableSessions: 0,
        secureStreamingGateway: false, sessionStartEnabled: false,
        message: "O gestor está online, mas ainda não existe um servidor Windows com GPU dedicada (ou VM com GPU passthrough) nem um gateway WebRTC seguro. Nenhuma sessão pode ser iniciada."
      });
      return;
    }
    if (req.method === "POST" && pathname === "/api/v1/sessions") {
      sendJson(res, 503, {
        error: "GPU_CAPACITY_NOT_CONFIGURED", sessionCreated: false,
        message: "Sem nós GPU configurados. O pedido foi recusado e nenhuma sessão foi criada."
      });
      return;
    }
    sendJson(res, 404, { error: "NOT_FOUND" });
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number.parseInt(process.env.PORT || "3000", 10);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT inválida.");
  createApp().listen(port, "0.0.0.0", () => process.stdout.write("PlayNOW Cloud API na porta " + port + ".\n"));
}