// 易理人生・獨立版 AI 接口
// 不綁任何一家 AI：
//   1. 在 Claude 裡開啟 → 用開啟者自己的 Claude 帳號（claude.use("sample")）
//   2. 設定裡填了金鑰 → Claude / ChatGPT / Gemini / 通用格式 直接產生
//   3. 用「易理人生.bat」打開（本機啟動器）→ 呼叫電腦上已登入的 AI 工具（Gemini CLI / Codex / Claude Code）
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
  if (c.tool === "gemini") c.tool = ""; // 舊版會自動存成 Gemini；個人帳號已停用，不再優先
  return c;
}
export function saveAI(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} }

// 同時有好幾段解讀在要 AI，所以檢查結果要共用同一個 Promise，避免互相誤判成「沒有 AI」
let samplePromise = null;
function claudeSample() {
  if (!samplePromise) {
    samplePromise = (async () => {
      try { if (typeof claude !== "undefined" && claude.use) return await claude.use("sample"); } catch (e) {}
      return null;
    })().then((s) => { if (!s) setTimeout(() => (samplePromise = null), 3000); return s; }); // 沒拿到就稍後允許重新檢查
  }
  return samplePromise;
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
export function token() {
  try {
    const t = new URLSearchParams(location.search).get("t");
    if (t) sessionStorage.setItem("yj-token", t);
    return t || sessionStorage.getItem("yj-token") || "";
  } catch (e) { return ""; }
}
export let LAN_URLS = [];
let localPromise = null;
export function detectLocal() {
  if (!localPromise) {
    localPromise = (async () => {
      if (!/^https?:$/.test(location.protocol) || !token()) return []; // 只有啟動器開的網址（附配對碼）才有本機 AI
      try {
        const r = await fetch("/api/tools", { headers: { "x-yj-token": token() } });
        if (r.ok) { const j = await r.json(); LAN_URLS = j.lan || []; return j.tools || []; }
      } catch (e) {}
      return [];
    })().then((t) => { if (!t.length) setTimeout(() => (localPromise = null), 3000); return t; });
  }
  return localPromise;
}
async function viaLocal(tool, prompt) {
  const r = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json", "x-yj-token": token() }, body: JSON.stringify({ tool, prompt }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw fail(j.code || "local_" + r.status, j.message);
  return j.text || "";
}

// 優先用設定裡選的工具；它沒登入、額度用完或已停用時，自動換下一個已安裝的工具。
// 失敗過的先記著，同一頁的其他解讀就不用再等它一次；全部失敗時重新來過，讓使用者登入後能直接重試
let failed = new Map();
async function viaTools(tools, prefer, prompt) {
  const order = [...new Set([prefer, ...tools])].filter((t) => tools.includes(t));
  for (const tool of order) {
    if (failed.has(tool)) continue;
    try {
      const text = await viaLocal(tool, prompt);
      if (!text.trim()) throw fail("tool_failed", "回應是空的");
      return text;
    } catch (e) {
      if (!/^tool_/.test(e.code || "")) throw e;
      failed.set(tool, { tool, code: e.code, message: e.message });
    }
  }
  const e = fail("tools_failed"); e.tools = order.map((t) => failed.get(t)).filter(Boolean);
  setTimeout(() => (failed = new Map()), 0);
  throw e;
}

// 所有 AI 共用的輸出規則與整理：直接給結果，不要開場白，不用 Markdown 符號
const RULES = "\n\n【輸出格式規則】直接從第一個【標題】開始寫，不要任何開場白、前言或「以下是……」之類的說明，也不要結尾客套話。標題只用【】，不要使用 **、#、* 等 Markdown 符號。不要逐字複述訪談摘要，直接寫出結果。";
// 稱呼規則：所有提示詞（含 JSON 格式）都加上，免得同一位個案在不同段落一下「他」一下「她」
const PERSON = "\n\n【稱呼規則】除非個案的主述或背景摘要明確寫出性別，否則提到個案時一律寫「個案」，不要用「他」或「她」，也不要自行推測性別；前面的解讀或指示用了「他」「她」也不要沿用。對個案說的句子照常用「你」。";
function clean(t) {
  let s = String(t || "").replace(/\r/g, "");
  s = s.replace(/\*\*/g, "").replace(/^#{1,6}\s*/gm, "").replace(/^\s*[-*]\s+(?=【)/gm, "");
  const i = s.indexOf("【");
  if (i > 0 && i < 200) s = s.slice(i); // 去掉第一個標題前的開場白
  return s.trim();
}
export async function interpret(prompt) {
  // 結構化輸出（逐爻診斷）不加文字規則、不做整理，交給呼叫端驗證 JSON
  if (String(prompt).startsWith("〔輸出格式：JSON〕")) return { text: String((await interpretRaw(prompt)).text || "") };
  const r = await interpretRaw(prompt + RULES);
  return { text: clean(r.text) };
}
async function interpretRaw(prompt) {
  prompt += PERSON;
  const c = loadAI();
  if (c.provider === "auto") {
    const s = await claudeSample();
    if (s) { const r = await s(prompt, { modelTier: "default", cache: false }); return { text: r.text }; }
    const tools = await detectLocal();
    if (tools.length) {
      return { text: await viaTools(tools, c.tool, prompt) };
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
