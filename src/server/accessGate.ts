import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { isIP } from "node:net";
import type { Request, RequestHandler, Response } from "express";

const COOKIE_NAME = "opennow_access";
const COOKIE_TTL_SECONDS = 12 * 60 * 60;
const MAX_ATTEMPTS = 8;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_TRACKED_ADDRESSES = 10_000;

const accessPassword = process.env.OPENNOW_ACCESS_PASSWORD ?? "";
const signingSecret = process.env.SESSION_SECRET ?? "development-only-secret";
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

if (process.env.NODE_ENV === "production") {
  if (accessPassword.length < 24) {
    throw new Error("OPENNOW_ACCESS_PASSWORD must contain at least 24 characters in production.");
  }
  if (signingSecret.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters in production.");
  }
}

function readAccessCookie(request: Pick<IncomingMessage, "headers">): string | null {
  const header = request.headers.cookie ?? "";
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 1) continue;
    if (part.slice(0, separator).trim() !== COOKIE_NAME) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

function signExpiry(expiresAt: number): Buffer {
  return createHmac("sha256", signingSecret)
    .update("OpenNOW-access:" + String(expiresAt))
    .digest();
}

function createAccessToken(): string {
  const expiresAt = Date.now() + COOKIE_TTL_SECONDS * 1000;
  return String(expiresAt) + "." + signExpiry(expiresAt).toString("base64url");
}

export function hasAccessCookie(request: Pick<IncomingMessage, "headers">): boolean {
  if (process.env.NODE_ENV !== "production") return true;

  const token = readAccessCookie(request);
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const expiresAt = Number(parts[0]);
  if (!Number.isSafeInteger(expiresAt)) return false;
  const now = Date.now();
  if (expiresAt <= now || expiresAt > now + COOKIE_TTL_SECONDS * 1000 + 60_000) return false;

  const supplied = Buffer.from(parts[1], "base64url");
  const expected = signExpiry(expiresAt);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

function passwordMatches(candidate: string): boolean {
  const suppliedHash = createHash("sha256").update(candidate, "utf8").digest();
  const expectedHash = createHash("sha256").update(accessPassword, "utf8").digest();
  return accessPassword.length > 0 && timingSafeEqual(suppliedHash, expectedHash);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}

function loginPage(message = ""): string {
  const error = message
    ? '<p class="error" role="alert">' + escapeHtml(message) + "</p>"
    : "";
  return [
    "<!doctype html><html lang=\"pt-PT\"><head>",
    '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    "<title>OpenNOW — Acesso privado</title>",
    "<style>",
    "*,*::before,*::after{box-sizing:border-box}",
    "body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#0b0d12;color:#f4f5f7;font:16px system-ui,-apple-system,Segoe UI,sans-serif}",
    "main{width:min(100%,390px);padding:30px;border:1px solid #303541;border-radius:18px;background:#151923;box-shadow:0 20px 70px #0006}",
    "h1{margin:0 0 8px;font-size:26px}p{color:#aeb6c5;line-height:1.5}",
    "label{display:block;margin:22px 0 8px;font-weight:600}",
    "input{width:100%;padding:14px;border:1px solid #414a5a;border-radius:10px;background:#0d1119;color:#fff;font:inherit}",
    "button{width:100%;margin-top:16px;padding:14px;border:0;border-radius:10px;background:#e7edf7;color:#10131a;font:600 16px system-ui;cursor:pointer}",
    ".error{color:#ff9b9b;margin-top:16px}.hint{font-size:13px;margin-top:18px}",
    "</style></head><body><main>",
    "<h1>OpenNOW</h1><p>Este site é privado. Introduz a palavra-passe que o administrador te forneceu.</p>",
    error,
    '<form method="post" action="/__access/login">',
    '<label for="password">Palavra-passe</label>',
    '<input id="password" name="password" type="password" autocomplete="current-password" required autofocus>',
    '<button type="submit">Entrar</button></form>',
    '<p class="hint">A sessão privada expira automaticamente após 12 horas.</p>',
    "</main></body></html>",
  ].join("");
}

function setAccessCookie(response: Response, token: string): void {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    COOKIE_NAME + "=" + encodeURIComponent(token)
      + "; Path=/; Max-Age=" + String(COOKIE_TTL_SECONDS)
      + "; HttpOnly; SameSite=Strict" + secure,
  );
}

function clearAccessCookie(response: Response): void {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    COOKIE_NAME + "=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT"
      + "; HttpOnly; SameSite=Strict" + secure,
  );
}

function getClientAddress(request: Request): string {
  // Render documents CF-Connecting-IP as the visitor IP header it overwrites at the edge.
  const forwardedClientIp = request.get("cf-connecting-ip")?.trim();
  if (forwardedClientIp && isIP(forwardedClientIp)) return forwardedClientIp;
  return request.socket.remoteAddress ?? "unknown";
}

function pruneExpiredAttempts(now: number): void {
  for (const [ip, state] of failedAttempts) {
    if (now >= state.resetAt) failedAttempts.delete(ip);
  }
}

function sendLoginPage(response: Response, status: number, message = ""): void {
  response.status(status);
  response.setHeader("Cache-Control", "no-store");
  response.type("html").send(loginPage(message));
}

export const accessGateMiddleware: RequestHandler = (
  request: Request,
  response: Response,
  next,
): void => {
  if (request.path === "/__access/login" && request.method === "POST") {
    const ip = getClientAddress(request);
    const now = Date.now();
    let state = failedAttempts.get(ip);

    if (!state && failedAttempts.size >= MAX_TRACKED_ADDRESSES) {
      pruneExpiredAttempts(now);
      if (failedAttempts.size >= MAX_TRACKED_ADDRESSES) {
        const oldestAddress = failedAttempts.keys().next().value;
        if (oldestAddress !== undefined) failedAttempts.delete(oldestAddress);
      }
    }
    if (!state || now >= state.resetAt) {
      state = { count: 0, resetAt: now + ATTEMPT_WINDOW_MS };
      failedAttempts.set(ip, state);
    }

    if (state.count >= MAX_ATTEMPTS) {
      response.setHeader("Retry-After", String(Math.max(1, Math.ceil((state.resetAt - now) / 1000))));
      sendLoginPage(response, 429, "Demasiadas tentativas. Tenta novamente mais tarde.");
      return;
    }

    const candidate = typeof request.body?.password === "string" ? request.body.password : "";
    if (!passwordMatches(candidate)) {
      state.count += 1;
      failedAttempts.delete(ip);
      failedAttempts.set(ip, state);
      sendLoginPage(response, 401, "Palavra-passe incorreta.");
      return;
    }

    failedAttempts.delete(ip);
    setAccessCookie(response, createAccessToken());
    response.redirect(303, "/");
    return;
  }

  if (request.path === "/__access/logout" && request.method === "POST") {
    clearAccessCookie(response);
    response.redirect(303, "/");
    return;
  }

  if (!hasAccessCookie(request)) {
    const acceptsHtml = (request.get("accept") ?? "").includes("text/html")
      && !request.path.startsWith("/api/");
    if (acceptsHtml) {
      sendLoginPage(response, 401);
    } else {
      response.status(401).setHeader("Cache-Control", "no-store");
      response.json({ error: "Private site: password required." });
    }
    return;
  }

  next();
};
