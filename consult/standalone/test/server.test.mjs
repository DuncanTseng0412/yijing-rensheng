import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const SERVER = fileURLToPath(new URL("../launcher/server.mjs", import.meta.url));
let port = 39100;
async function start(t, { lan = false, dir = fs.mkdtempSync(path.join(os.tmpdir(), "yili-srv-")), p = port++ } = {}) {
  const state = path.join(dir, "state.json"); fs.rmSync(state, { force: true });
  const c = spawn(process.execPath, [SERVER, ...(lan ? ["--lan"] : [])], { env: { ...process.env, YILI_NO_OPEN: "1", YILI_STATE_FILE: state, YILI_DATA_DIR: dir, YILI_PORT: String(p) }, stdio: "ignore" });
  const stop = () => new Promise((r) => { c.exitCode !== null || c.signalCode ? r() : (c.once("exit", r), c.kill()); });
  t.after(stop);
  for (let i = 0; i < 100 && !fs.existsSync(state); i++) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 50));
  const s = JSON.parse(fs.readFileSync(state, "utf8")), u = new URL(s.url), token = u.searchParams.get("t");
  const api = async (m, pth, body, origin = u.origin) => { const r = await fetch(origin + pth, { method: m, headers: { "x-yj-token": token }, body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
  return { s, u, token, api, stop, dir };
}
test("重新啟動用同一個連線埠，資料讀得回來", async (t) => {
  const a = await start(t, { p: 39050 }); const c = (await a.api("POST", "/api/records/case", { code: "A1" })).body; await a.stop();
  const b = await start(t, { p: 39050, dir: a.dir });
  assert.equal(b.u.port, a.u.port); assert.equal((await b.api("GET", "/api/records")).body.cases[0].id, c.id);
});
test("大量中文分段傳送不會亂碼", async (t) => {
  const a = await start(t), c = (await a.api("POST", "/api/records/case", { code: "A1" })).body, q = "易理人生諮詢".repeat(60000);
  assert.equal((await a.api("POST", "/api/records/session", { caseId: c.id, session: { id: "sess-0001", q } })).status, 200);
  assert.equal((await a.api("GET", "/api/records/case?id=" + c.id)).body.sessions[0].q, q);
});
test("沒有配對碼或 Host 不對就拒絕", async (t) => {
  const a = await start(t); assert.equal((await fetch(a.u.origin + "/api/records")).status, 403);
  const st = await new Promise((r) => http.get({ host: "127.0.0.1", port: a.u.port, path: "/api/records", headers: { host: "evil.example", "x-yj-token": a.token } }, (x) => { x.resume(); r(x.statusCode); }));
  assert.equal(st, 403);
});
test("手機連線模式：手機拿正確配對碼也讀不到紀錄，本機可以", async (t) => {
  const a = await start(t, { lan: true }); if (!a.s.lan.length) return t.skip("沒有區域網路位址");
  const o = new URL(a.s.lan[0]).origin;
  assert.equal((await a.api("GET", "/api/tools", null, o)).status, 200);
  for (const p of ["/api/records", "/api/records/export", "/api/settings"]) assert.deepEqual(await a.api("GET", p, null, o), { status: 403, body: { code: "local_only" } });
  assert.equal((await a.api("GET", "/api/records")).status, 200);
});
test("連線埠被占用時仍能啟動", async (t) => {
  const a = await start(t, { p: 39060 }), b = await start(t, { p: 39060 }); assert.notEqual(a.u.port, b.u.port);
  assert.equal((await b.api("GET", "/api/records")).status, 200);
});
test("寫入失敗回報錯誤", async (t) => {
  const a = await start(t); fs.writeFileSync(path.join(a.dir, "個案"), "擋住資料夾");
  const r = await a.api("POST", "/api/records/case", { code: "A1" }); assert.equal(r.status, 500); assert.equal(r.body.code, "write_failed");
});
test("AI 工具失敗時分辨原因，Gemini 帶信任設定", { skip: process.platform === "win32" }, async (t) => {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), "yili-bin-"));
  const fake = (n, body) => fs.writeFileSync(path.join(bin, n), "#!/bin/sh\ncat >/dev/null\n" + body, { mode: 0o755 });
  fake("codex", 'echo "Error: Not logged in. Run codex login or set CODEX_API_KEY." >&2; exit 1');
  fake("claude", 'echo "Claude usage limit reached"; exit 1');
  fake("gemini", 'if [ "$GEMINI_CLI_TRUST_WORKSPACE" = true ]; then echo 好; else exit 55; fi');
  const old = process.env.PATH; process.env.PATH = bin + ":/usr/bin:/bin"; let a; try { a = await start(t); } finally { process.env.PATH = old; }
  assert.deepEqual((await a.api("GET", "/api/tools")).body.tools, ["claude", "codex", "gemini"]);
  const ask = async (tool) => (await a.api("POST", "/api/ai", { tool, prompt: "你好" })).body;
  const x = await ask("codex"); assert.equal(x.code, "tool_login"); assert.match(x.message, /Not logged in/);
  assert.equal((await ask("claude")).code, "tool_quota"); assert.equal((await ask("gemini")).text, "好");
});

test("Claude 用乾淨模式執行；舊版不認得參數時改用原本的方式", { skip: process.platform === "win32" }, async () => {
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path"), { spawn } = await import("node:child_process"), { fileURLToPath } = await import("node:url"), assert = (await import("node:assert/strict")).default;
  const run = async (script, port) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "yili-cli-")), state = path.join(dir, "s.json");
    fs.writeFileSync(path.join(dir, "claude"), "#!/bin/sh\ncat >/dev/null\n" + script, { mode: 0o755 });
    const child = spawn(process.execPath, [fileURLToPath(new URL("../launcher/server.mjs", import.meta.url))], { env: { ...process.env, PATH: dir + ":/usr/bin:/bin", YILI_NO_OPEN: "1", YILI_STATE_FILE: state, YILI_DATA_DIR: path.join(dir, "d"), YILI_PORT: String(port) }, stdio: "ignore" });
    try {
      for (let i = 0; i < 200 && !(fs.existsSync(state) && fs.readFileSync(state, "utf8")); i++) await new Promise((r) => setTimeout(r, 50));
      const info = JSON.parse(fs.readFileSync(state, "utf8")), u = new URL(info.url);
      assert.equal(path.resolve(info.root), path.resolve(fileURLToPath(new URL("..", import.meta.url)))); assert.match(info.version, /^\d+\.\d+\.\d+/);
      const r = await fetch(u.origin + "/api/ai", { method: "POST", headers: { "x-yj-token": u.searchParams.get("t") }, body: JSON.stringify({ tool: "claude", prompt: "測試" }) });
      return (await r.json()).text;
    } finally { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
  };
  const [now, old] = await Promise.all([run('echo "$*"', 39461), run('case "$*" in *safe-mode*) echo "error: unknown option" >&2; exit 1;; esac; echo "$*"', 39462)]);
  assert.match(now, /--safe-mode --no-session-persistence/);
  assert.equal(old, "-p --output-format text");
});
