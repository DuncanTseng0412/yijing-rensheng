// 易理人生・本機啟動器（比照天賦）：node launcher/server.mjs
// - 只在本機 127.0.0.1 提供 dist/ 的畫面，網址附一次性的配對碼
// - /api/ai 把提示詞交給這台電腦上已登入的 AI 工具（Gemini CLI / Codex / Claude Code），
//   用的是諮詢師自己的帳號；本程式沒有任何網上伺服器，也不收集資料
// - /api/records、/api/settings 把個案紀錄存成這台電腦上的檔案，只有這台電腦的瀏覽器能讀寫，手機平板不行
// 需要 Node.js 18 以上，不需要安裝任何套件。
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { openStore } from "./records.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(HERE, "..", "dist");
let VERSION = ""; try { VERSION = JSON.parse(fs.readFileSync(path.join(HERE, "..", "version.json"), "utf8")).version; } catch (e) {}
const WIN = process.platform === "win32";
// 「允許手機、平板連線」模式：同一個 Wi-Fi 下的手機輸入電腦顯示的網址即可使用，配對碼改為好輸入的 6 位數字
const LAN = process.argv.includes("--lan") || process.env.YILI_LAN === "1";
const TOKEN = LAN ? String(crypto.randomInt(100000, 1000000)) : crypto.randomBytes(12).toString("hex");
// 固定用同一個連線埠：瀏覽器把不同連線埠當成不同網站，每次都換的話，存在瀏覽器裡的設定與金鑰會讀不到
const PORT = Number(process.env.YILI_PORT) || 38420;
const store = openStore();
const TIMEOUT_MS = 240000;
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webp": "image/webp", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };

// 支援的 AI 工具（依優先順序，Claude 為主）：提示詞一律從標準輸入送進去，不放在指令列上
const TOOLS = {
  // safe-mode：不載入使用者自己的外掛、hook、技能與個人設定，免得混進解讀；no-session-persistence：個案內容不留在 Claude 的對話紀錄。
  // 舊版不認得這些參數時，改用 plain 再跑一次
  claude: { bin: "claude", args: () => ["-p", "--output-format", "text", "--safe-mode", "--no-session-persistence"], plain: () => ["-p", "--output-format", "text"] },
  codex: { bin: "codex", args: (out) => ["exec", "--skip-git-repo-check", "--sandbox", "read-only", "--output-last-message", out, "-"], lastMessageFile: true },
  // Google 從 2026-06-18 起不再讓個人帳號使用 Gemini CLI，所以排最後；新版在不信任的資料夾會直接拒絕執行，這裡只在自己建立的空資料夾裡跑
  gemini: { bin: "gemini", args: () => ["-p", "請完整依照下列指示，用繁體中文回答，只輸出解讀內容本身："], env: { GEMINI_CLI_TRUST_WORKSPACE: "true" } },
};

function which(bin) {
  return new Promise((res) => execFile(WIN ? "where" : "which", [bin], { windowsHide: true }, (err, out) => res(!err && String(out).trim() ? String(out).trim().split(/\r?\n/)[0] : null)));
}
let toolCache = null;
async function detect() {
  if (toolCache) return toolCache;
  const found = [];
  for (const k of Object.keys(TOOLS)) if (await which(TOOLS[k].bin)) found.push(k);
  toolCache = found;
  setTimeout(() => (toolCache = null), 30000);
  return found;
}

// 從工具自己的錯誤訊息判斷原因，畫面才能告訴使用者該做什麼
export function reason(msg) {
  const m = String(msg || "");
  if (/IneligibleTier|UNSUPPORTED_CLIENT|not eligible for Gemini|no longer supported for/i.test(m)) return "tool_retired";
  if (/not logged in|please run \/login|codex login|set an auth method|unauthorized|\b401\b|invalid authentication|(token|session)[^.\n]{0,30}(expired|revoked)|sign in again|api key not valid/i.test(m)) return "tool_login";
  if (/usage limit|rate.?limit|hit your [^.\n]{0,20}limit|limit reached|quota|\b429\b|credit balance|RESOURCE_EXHAUSTED/i.test(m)) return "tool_quota";
  if (/requires a newer version|please (update|upgrade)|needs an update/i.test(m)) return "tool_outdated";
  if (/ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|fetch failed|error sending request/i.test(m)) return "tool_network";
  return "tool_failed";
}

const q = (s) => (/[\s"&|<>^()]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
const oldCli = new Set();
async function runTool(name, prompt) {
  try { return await runOnce(name, prompt); }
  catch (e) {
    if (!TOOLS[name].plain || oldCli.has(name) || !/unknown option/i.test(e.message || "")) throw e;
    oldCli.add(name);
    return runOnce(name, prompt);
  }
}
function runOnce(name, prompt) {
  return new Promise((resolve, reject) => {
    const t = TOOLS[name];
    const work = fs.mkdtempSync(path.join(os.tmpdir(), "yili-"));
    const out = path.join(work, "last.txt");
    const args = oldCli.has(name) ? t.plain() : t.args(out);
    // Windows 上 npm 安裝的工具是 .cmd，需經由命令列執行；參數都是固定字串，提示詞走標準輸入
    const env = { ...process.env, ...t.env };
    const child = WIN
      ? spawn([t.bin, ...args].map(q).join(" "), { cwd: work, env, shell: true, windowsHide: true })
      : spawn(t.bin, args, { cwd: work, env, windowsHide: true });
    let stdout = "", stderr = "", done = false;
    const finish = (fn) => { if (done) return; done = true; clearTimeout(timer); try { fs.rmSync(work, { recursive: true, force: true }); } catch (e) {} fn(); };
    const timer = setTimeout(() => { try { child.kill(); } catch (e) {} finish(() => reject({ code: "timeout" })); }, TIMEOUT_MS);
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("error", () => finish(() => reject({ code: "tool_missing" })));
    child.on("close", (code) => {
      let text = stdout;
      if (t.lastMessageFile) { try { text = fs.readFileSync(out, "utf8"); } catch (e) {} }
      text = String(text).trim();
      finish(() => { if (code === 0 && text) return resolve(text); const all = (stderr + "\n" + stdout).trim(); reject({ code: reason(all), message: all.slice(-600) || "沒有任何回應（結束代碼 " + code + "）" }); });
    });
    child.stdin.on("error", () => {});
    child.stdin.end(prompt);
  });
}

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
// 先收齊位元組再轉成文字，中文字才不會在分段處變成亂碼
function readBody(req, max = 800000) {
  return new Promise((res, rej) => {
    const parts = []; let n = 0;
    req.on("data", (d) => { n += d.length; if (n > max) { rej(new Error("too large")); req.destroy(); } else parts.push(d); });
    req.on("end", () => res(Buffer.concat(parts).toString("utf8")));
    req.on("error", rej);
  });
}

/* ---------- 個案紀錄：只限這台電腦 ---------- */
const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const isLocal = (req) => LOOPBACK.has(req.socket.remoteAddress) && /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || "");
const RECORD_API = {
  "GET /api/records": () => ({ dir: store.dir, ...store.list() }),
  "GET /api/records/case": (_b, u) => store.getCase(u.searchParams.get("id")),
  "GET /api/records/export": () => store.exportAll(),
  "GET /api/settings": () => store.getSettings(),
  "POST /api/records/case": (b) => { const { sessions, ...c } = store.saveCase(b); return c; },
  "POST /api/records/session": (b) => store.saveSession(b.caseId, b.session),
  "POST /api/records/delete": (b) => { if (b.all === true) store.deleteAll(); else if (b.sessionId) store.deleteSession(b.caseId, b.sessionId); else store.deleteCase(b.caseId); return { ok: true }; },
  "POST /api/records/import": (b) => store.importAll(b),
  "POST /api/settings": (b) => store.saveSettings(b),
};
async function records(req, res, url) {
  if (!isLocal(req)) return send(res, 403, { code: "local_only" });
  const fn = RECORD_API[req.method + " " + url.pathname];
  if (!fn) return send(res, 404, { code: "not_found" });
  let body = null;
  if (req.method === "POST") {
    try { body = JSON.parse(await readBody(req, url.pathname.endsWith("/import") ? 200e6 : 8e6)); } catch (e) { return send(res, 400, { code: "bad_request" }); }
    if (!body || typeof body !== "object") return send(res, 400, { code: "bad_request" });
  }
  try { return send(res, 200, fn(body, url)); }
  catch (e) { // 自訂代碼是小寫；ENOSPC、EACCES 等是系統寫入錯誤
    const known = /^[a-z_]+$/.test(e.code || "");
    return send(res, e.code === "not_found" ? 404 : known ? 400 : 500, { code: known ? e.code : "write_failed", message: known ? "" : String(e.code || e.message) });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname.startsWith("/api/")) {
    if (req.headers["x-yj-token"] !== TOKEN) return send(res, 403, { code: "bad_token" });
    if (url.pathname === "/api/settings" || url.pathname.startsWith("/api/records")) return records(req, res, url);
    if (url.pathname === "/api/tools" && req.method === "GET") return send(res, 200, { tools: await detect(), lan: LAN ? lanUrls() : [] });
    if (url.pathname === "/api/ai" && req.method === "POST") {
      let body;
      try { body = JSON.parse(await readBody(req)); } catch (e) { return send(res, 400, { code: "bad_request" }); }
      const tools = await detect();
      if (!body || typeof body.prompt !== "string" || !body.prompt.trim()) return send(res, 400, { code: "bad_request" });
      if (!tools.includes(body.tool)) return send(res, 400, { code: "tool_missing" });
      try { return send(res, 200, { text: await runTool(body.tool, body.prompt) }); }
      catch (e) { return send(res, 502, { code: e.code || "tool_failed", message: e.message || "" }); }
    }
    return send(res, 404, { code: "not_found" });
  }
  let p = decodeURIComponent(url.pathname);
  if (p === "/") p = "/index.html";
  const file = path.normalize(path.join(DIST, p));
  if (!file.startsWith(DIST + path.sep)) return send(res, 403, "forbidden", "text/plain");
  fs.readFile(file, (err, data) => (err ? send(res, 404, "not found", "text/plain") : send(res, 200, data, MIME[path.extname(file)] || "application/octet-stream")));
});

function lanUrls() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const n of list || []) if (n.family === "IPv4" && !n.internal) out.push("http://" + n.address + ":" + PORT + "/?t=" + TOKEN);
  return out;
}
function openBrowser(u) {
  if (process.env.YILI_NO_OPEN) return;
  if (WIN) spawn("cmd", ["/c", "start", '""', u], { windowsHide: true, detached: true });
  else spawn(process.platform === "darwin" ? "open" : "xdg-open", [u], { detached: true, stdio: "ignore" }).on("error", () => {});
}

const HOST = LAN ? "0.0.0.0" : "127.0.0.1";
server.on("listening", async () => {
  const u = "http://127.0.0.1:" + server.address().port + "/?t=" + TOKEN;
  const tools = await detect();
  console.log("\n  易理人生已啟動：" + u);
  if (LAN) {
    console.log("\n  【手機、平板】連上和這台電腦相同的 Wi-Fi，在瀏覽器輸入下面其中一個網址：");
    for (const x of lanUrls()) console.log("    " + x);
    console.log("  配對碼：" + TOKEN + "（每次啟動都會換新；只有知道配對碼的裝置能使用 AI）");
    console.log("  若 Windows 跳出防火牆提示，請選「允許」私人網路。");
  }
  console.log("  找到的 AI 工具：" + (tools.length ? tools.join("、") : "（沒有，請參考操作說明安裝 Gemini CLI、Codex 或 Claude Code）"));
  console.log("  瀏覽器會自動打開；沒打開的話，把上面的網址複製到瀏覽器。");
  console.log("  使用完畢關閉這個視窗即可。\n");
  if (process.env.YILI_STATE_FILE) {
    try { fs.writeFileSync(process.env.YILI_STATE_FILE, JSON.stringify({ url: u, lan: LAN ? lanUrls() : [], tools, dataDir: store.dir, root: path.join(HERE, ".."), version: VERSION }), "utf8"); } catch (e) {}
  }
  openBrowser(u);
});
let retried = false;
server.on("error", (e) => {
  // 一般模式下連線埠被別的程式占用時，改用任一個可用的（個案紀錄在檔案裡，不受影響）
  if (e.code === "EADDRINUSE" && !LAN && !retried) { retried = true; server.listen(0, HOST); return; }
  if (process.env.YILI_STATE_FILE) {
    try { fs.writeFileSync(process.env.YILI_STATE_FILE, JSON.stringify({ error: e.code || String(e) }), "utf8"); } catch (x) {}
  }
  console.error("  無法啟動：" + (e.code === "EADDRINUSE" ? "連線埠已被占用，可能已經開著一份易理人生。" : e.message));
  process.exit(1);
});
server.listen(PORT, HOST);
