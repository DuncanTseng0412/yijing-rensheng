// 易理人生・本機啟動器（比照天賦）：node launcher/server.mjs
// - 只在本機 127.0.0.1 提供 dist/ 的畫面，網址附一次性的配對碼
// - /api/ai 把提示詞交給這台電腦上已登入的 AI 工具（Gemini CLI / Codex / Claude Code），
//   用的是諮詢師自己的帳號；本程式沒有任何網上伺服器，也不收集資料
// 需要 Node.js 18 以上，不需要安裝任何套件。
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(HERE, "..", "dist");
const WIN = process.platform === "win32";
// 「允許手機、平板連線」模式：同一個 Wi-Fi 下的手機輸入電腦顯示的網址即可使用，配對碼改為好輸入的 6 位數字
const LAN = process.argv.includes("--lan") || process.env.YILI_LAN === "1";
const TOKEN = LAN ? String(crypto.randomInt(100000, 1000000)) : crypto.randomBytes(12).toString("hex");
const LAN_PORT = 38420;
const TIMEOUT_MS = 240000;
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webp": "image/webp", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };

// 支援的 AI 工具：提示詞一律從標準輸入送進去，不放在指令列上
const TOOLS = {
  gemini: { bin: "gemini", args: () => ["-p", "請完整依照下列指示，用繁體中文回答，只輸出解讀內容本身："] },
  codex: { bin: "codex", args: (out) => ["exec", "--skip-git-repo-check", "--sandbox", "read-only", "--output-last-message", out, "-"], lastMessageFile: true },
  claude: { bin: "claude", args: () => ["-p", "--output-format", "text"] },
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

const q = (s) => (/[\s"&|<>^()]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
function runTool(name, prompt) {
  return new Promise((resolve, reject) => {
    const t = TOOLS[name];
    const work = fs.mkdtempSync(path.join(os.tmpdir(), "yili-"));
    const out = path.join(work, "last.txt");
    const args = t.args(out);
    // Windows 上 npm 安裝的工具是 .cmd，需經由命令列執行；參數都是固定字串，提示詞走標準輸入
    const child = WIN
      ? spawn([t.bin, ...args].map(q).join(" "), { cwd: work, shell: true, windowsHide: true })
      : spawn(t.bin, args, { cwd: work, windowsHide: true });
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
      finish(() => (code === 0 && text ? resolve(text) : reject({ code: "tool_failed", message: (stderr || stdout).slice(-600) })));
    });
    child.stdin.on("error", () => {});
    child.stdin.end(prompt);
  });
}

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req) {
  return new Promise((res, rej) => { let b = ""; req.on("data", (d) => { b += d; if (b.length > 200000) { rej(new Error("too large")); req.destroy(); } }); req.on("end", () => res(b)); });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname.startsWith("/api/")) {
    if (req.headers["x-yj-token"] !== TOKEN) return send(res, 403, { code: "bad_token" });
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
  for (const list of Object.values(os.networkInterfaces())) for (const n of list || []) if (n.family === "IPv4" && !n.internal) out.push("http://" + n.address + ":" + LAN_PORT + "/?t=" + TOKEN);
  return out;
}
function openBrowser(u) {
  if (process.env.YILI_NO_OPEN) return;
  if (WIN) spawn("cmd", ["/c", "start", '""', u], { windowsHide: true, detached: true });
  else spawn(process.platform === "darwin" ? "open" : "xdg-open", [u], { detached: true, stdio: "ignore" }).on("error", () => {});
}

server.listen(LAN ? LAN_PORT : Number(process.env.YILI_PORT) || 0, LAN ? "0.0.0.0" : "127.0.0.1", async () => {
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
    try { fs.writeFileSync(process.env.YILI_STATE_FILE, JSON.stringify({ url: u, lan: LAN ? lanUrls() : [], tools }), "utf8"); } catch (e) {}
  }
  openBrowser(u);
});
server.on("error", (e) => {
  if (process.env.YILI_STATE_FILE) {
    try { fs.writeFileSync(process.env.YILI_STATE_FILE, JSON.stringify({ error: e.code || String(e) }), "utf8"); } catch (x) {}
  }
  console.error("  無法啟動：" + (e.code === "EADDRINUSE" ? "連線埠已被占用，可能已經開著一份易理人生。" : e.message));
  process.exit(1);
});
