import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "./server.mjs";
async function withServer(run) {
  const server = createApp({ allowedOrigins: new Set(["https://playnow-cloud.onrender.com"]) });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  try { await run("http://127.0.0.1:" + port); }
  finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
}
test("health endpoint works", async () => withServer(async (base) => {
  const res = await fetch(base + "/healthz"); const json = await res.json();
  assert.equal(res.status, 200); assert.equal(json.ok, true); assert.equal(json.gpuWorkers, 0);
}));
test("capacity fails closed with zero workers", async () => withServer(async (base) => {
  const res = await fetch(base + "/api/v1/capacity", { headers: { Origin: "https://playnow-cloud.onrender.com" } }); const json = await res.json();
  assert.equal(res.status, 200); assert.equal(json.availableSessions, 0); assert.equal(json.sessionStartEnabled, false);
  assert.equal(res.headers.get("access-control-allow-origin"), "https://playnow-cloud.onrender.com");
}));
test("session creation is refused when GPU capacity is absent", async () => withServer(async (base) => {
  const res = await fetch(base + "/api/v1/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }); const json = await res.json();
  assert.equal(res.status, 503); assert.equal(json.sessionCreated, false); assert.equal(json.error, "GPU_CAPACITY_NOT_CONFIGURED");
}));
test("unapproved origins are rejected", async () => withServer(async (base) => {
  const res = await fetch(base + "/api/v1/capacity", { headers: { Origin: "https://attacker.example" } }); const json = await res.json();
  assert.equal(res.status, 403); assert.equal(json.error, "ORIGIN_NOT_ALLOWED"); assert.equal(res.headers.get("access-control-allow-origin"), null);
}));
test("unknown routes return 404", async () => withServer(async (base) => {
  const res = await fetch(base + "/nope"); const json = await res.json();
  assert.equal(res.status, 404); assert.equal(json.error, "NOT_FOUND");
}));