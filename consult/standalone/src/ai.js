// 易理人生・獨立版 AI 接口
// 不綁任何一家 AI：
//   1. 在 Claude 裡開啟 → 用開啟者自己的 Claude 帳號（claude.use("sample")）
//   2. 設定裡填了金鑰 → Claude / ChatGPT / Gemini / 通用格式 直接產生
//   3. 用「啟動易理人生」打開（本機啟動器）→ 呼叫電腦上已登入的 AI 工具（Gemini CLI / Codex / Claude Code）
//   4. 都沒有 → 丟出 {code:"no_ai"}，畫面說明怎麼接上 AI（不提供複製貼回）
const KEY = "yjrs-ai-provider-v1";
export const PROVIDERS = {
  auto: { label: "自動（建議）：在 Claude 裡用 Claude；用啟動器開啟時用電腦上的 AI 工具" },
  claude: { label: "Claude 金鑰（Anthropic）", model: "claude-sonnet-5-5", keyHint: "sk-ant-…" },
  openai: { label: "ChatGPT 金鑰（OpenAI）", model: "gpt-5-mini", keyHint: "sk-…" },
  gemini: { label: "Gemini 金鑰（Google，有免費額度）", model: "gemini-2.5-flash", keyHint: "AIza…" },
  custom: { label: "其他 AI（通用 OpenAI 格式）", model: "", keyHint: "金鑰" },
};

export function loadAI() {
  let c = { provider: "auto", key: "", model: "", base: "", tool: "" };
  try { Object.assign(c, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  if (!PROVIDERS[c.provider]) c.provider = "auto";
  return c;
}
export function saveAI(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} }

let sampleFn; // undefined = 尚未檢查
async function claudeSample() {
  if (sampleFn !== undefined) return sampleFn;
  sampleFn = null;
  try { if (typeof claude !== "undefined" && claude.use) sampleFn = await claude.use("sample"); } catch (e) { sampleFn = null; }
  return sampleFn;
}

function fail(code, message) { const e = new Error(message || code); e.code = code; return e; }

async function viaKey(c, prompt) {
  const model = c.model || PROVIDERS[c.provider].model;
  let r, j;
  if (c.provider === "claude") {
    r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": c.key, "anthropic-version": "2023-06-01", "content-type": "application/json", "anthropic-dangerous-direct-browser-access": "true" },
      body: JSON.stringify({ model, max_tokens: 3000, messages: [{ role: "user", content: prompt }] }),
    });
    if (!r.ok) throw fail("http_" + r.status, await r.text());
    j = await r.json();
    return (j.content || []).map((x) => x.text || "").join("");
  }
  if (c.provider === "gemini") {
    r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
      method: "POST",
      headers: { "x-goog-api-key": c.key, "content-type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
    });
    if (!r.ok) throw fail("http_" + r.status, await r.text());
    j = await r.json();
    return ((j.candidates || [])[0]?.content?.parts || []).map((p) => p.text || "").join("");
  }
  // openai 與通用格式（DeepSeek、OpenRouter、本機 Ollama 等相容服務）
  const base = c.provider === "openai" ? "https://api.openai.com/v1" : (c.base || "").replace(/\/+$/, "");
  if (!base) throw fail("no_base");
  r = await fetch(base + "/chat/completions", {
    method: "POST",
    headers: { authorization: "Bearer " + c.key, "content-type": "application/json" },
    body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }] }),
  });
  if (!r.ok) throw fail("http_" + r.status, await r.text());
  j = await r.json();
  return j.choices?.[0]?.message?.content || "";
}

/* ---------- 本機啟動器 ---------- */
function token() {
  try {
    const t = new URLSearchParams(location.search).get("t");
    if (t) sessionStorage.setItem("yj-token", t);
    return t || sessionStorage.getItem("yj-token") || "";
  } catch (e) { return ""; }
}
export let LAN_URLS = [];
let localTools; // undefined = 尚未檢查；[] = 沒有啟動器
export async function detectLocal() {
  if (localTools !== undefined) return localTools;
  localTools = [];
  if (!/^https?:$/.test(location.protocol) || !token()) return localTools; // 只有啟動器開的網址（附配對碼）才有本機 AI
  try {
    const r = await fetch("/api/tools", { headers: { "x-yj-token": token() } });
    if (r.ok) { const j = await r.json(); localTools = j.tools || []; LAN_URLS = j.lan || []; }
  } catch (e) {}
  return localTools;
}
async function viaLocal(tool, prompt) {
  const r = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json", "x-yj-token": token() }, body: JSON.stringify({ tool, prompt }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw fail(j.code || "local_" + r.status, j.message);
  return j.text || "";
}

export async function interpret(prompt) {
  const c = loadAI();
  if (c.provider === "auto") {
    const s = await claudeSample();
    if (s) { const r = await s(prompt, { modelTier: "default", cache: false }); return { text: r.text }; }
    const tools = await detectLocal();
    if (tools.length) {
      const tool = tools.includes(c.tool) ? c.tool : tools[0];
      const text = await viaLocal(tool, prompt);
      if (!text.trim()) throw fail("empty");
      return { text };
    }
    throw fail("no_ai");
  }
  if (c.key || c.provider === "custom") {
    const text = await viaKey(c, prompt);
    if (!text.trim()) throw fail("empty");
    return { text };
  }
  throw fail("no_key");
}
