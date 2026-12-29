// 易理人生・個案紀錄（畫面）：只有用電腦上的「易理人生」開啟時才啟用，紀錄存成這台電腦上的檔案。
// 不改 legacy.ts：打包時補丁提供 window.YJ_APP，這裡定時比對目前的諮詢內容，有變動就自動保存。
import { token } from "./ai.js";

const K = { cur: "yjrs-cur", resume: "yjrs-resume", ses: "yjrs-session", cache: "yjrs-ai-v1", prep: "yjrs-prep-v1", bg: "yjrs-bg-v1", cfg: "yjrs-settings", ai: "yjrs-ai-provider-v1", priv: "yjrs-priv-ok" };
const WORK = [K.cur, K.resume, K.ses, K.cache, K.prep, K.bg];
const get = (k) => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const obj = (s) => { try { const o = JSON.parse(s || "{}"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } };
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const $ = (id) => document.getElementById(id);
const p2 = (n) => String(n).padStart(2, "0");
const day = (t) => { const d = new Date(t); return d.getFullYear() + "/" + p2(d.getMonth() + 1) + "/" + p2(d.getDate()); };
const clock = (t) => { const d = new Date(t); return p2(d.getHours()) + ":" + p2(d.getMinutes()); };
const isClient = () => document.body.classList.contains("yj-client");

let ON = false, CASE = null, CUR = {}, stopped = false, resumed = false, lastSettings = "";

const ERR = {
  code_taken: "這個代號已經有人使用，請換一個。", no_code: "請先填個案代號。", bad_backup: "這不是易理人生的備份檔，或檔案已經損壞。原本的紀錄沒有變動。",
  broken: "這位個案的檔案毀損，沒有寫入。請到紀錄資料夾保留原檔，再匯入備份。", not_found: "找不到這筆紀錄，可能已經刪除。", bad_token: "易理人生已重新啟動，請關閉這個分頁，改用新開的分頁。",
  offline: "連不到易理人生，請確認右下角的圖示還在。", write_failed: "無法寫入檔案，請檢查磁碟空間與資料夾權限。",
};
const errMsg = (e) => ERR[e && e.code] || "沒有成功，請再試一次。";
async function api(method, path, body) {
  let r;
  try { r = await fetch(path, { method, headers: { "x-yj-token": token(), "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, cache: "no-store" }); }
  catch (e) { throw { code: "offline" }; }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw { code: j.code || "http" };
  return j;
}

/* ---------- 啟動前：把存檔的設定放回瀏覽器，並確認目前是哪位個案 ---------- */
const settingsNow = () => { const ai = obj(get(K.ai)); delete ai.key; return { cfg: obj(get(K.cfg)), ai, privOk: !!get(K.priv) }; };
export async function prepareRecords() {
  if (!/^(127\.0\.0\.1|localhost)$/.test(location.hostname) || !token()) return false;
  let s;
  try { s = await api("GET", "/api/settings"); } catch (e) { return false; }
  ON = true;
  if (s.cfg) put(K.cfg, JSON.stringify(s.cfg));
  if (s.ai) { const mine = obj(get(K.ai)); put(K.ai, JSON.stringify({ ...s.ai, key: mine.provider === s.ai.provider ? mine.key || "" : "" })); }
  if (s.privOk) put(K.priv, "1");
  lastSettings = JSON.stringify(settingsNow());
  if (!s.cfg && !s.ai && !s.privOk && lastSettings !== '{"cfg":{},"ai":{},"privOk":false}') lastSettings = "";
  CUR = obj(get(K.cur));
  if (CUR.caseId) {
    try { CASE = await api("GET", "/api/records/case?id=" + encodeURIComponent(CUR.caseId)); }
    catch (e) { if (e.code === "not_found") { wipe(); CUR = {}; } }
  }
  const r = obj(get(K.resume)); if (!r.ai) reopen(r);
  if (r.ai) { window.YJ_AIC0 = r.ai; window.YJ_SUM0 = r.sum || null; resumed = true; }
  try { localStorage.removeItem(K.resume); } catch (e) {}
  window.YJ_PRIV_TXT = "解讀時，個案的主述、季節、六爻的回答和背景摘要，會送到你選用的 AI 服務（例如 Claude、ChatGPT、Gemini）產生解讀。請用代號，不要輸入姓名、電話或公司名稱。個案紀錄存成這台電腦上的檔案，不會上傳；可以在「個案紀錄」備份或刪除。";
  return true;
}
// 關掉再開、重新整理：先把這一次已存的解讀帶回來，自動保存才不會用空白的解讀蓋掉它。
// 內容不一樣時：紀錄後來被別的瀏覽器或分頁更新過，以紀錄為準；否則是這裡剛改、還沒存到的，以瀏覽器為準。
// CUR.at 是這個瀏覽器最後一次存檔的時間；1.4.0 以前沒有記，改看哪一份走得比較後面。
const same = (x) => JSON.stringify([x.cat || "", x.q || "", obj(JSON.stringify(x.sea || {})), [...(x.mv || [])].sort(), (x.dx || {}).lines || []]);
function reopen(r) {
  const s = CASE && CUR.sid && (CASE.sessions || []).find((x) => x.id === CUR.sid); if (!s || !s.snap) return;
  const now = [get(K.ses), sessionStorage.getItem(K.ses)].map(obj).sort((a, b) => (b.ts || 0) - (a.ts || 0))[0];
  const newer = CUR.at ? CUR.at === s.updatedAt : (now.reached || 0) > (s.snap.reached || 0);
  if (same(now) !== same(s.snap)) { if (newer) return; put(K.ses, JSON.stringify({ ...s.snap, ts: Date.now() })); }
  CUR.at = s.updatedAt; put(K.cur, JSON.stringify(CUR));
  r.ai = s.ai || {}; r.sum = s.sum || null;
}
function wipe() { WORK.forEach((k) => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} }); }
// 換個案、接續舊紀錄都重新載入頁面，前一位的內容不會留在畫面或提示詞裡
function restart(set) {
  stopped = true; window.__yjWiped = true; window.onbeforeunload = null;
  wipe();
  for (const k in set || {}) if (set[k]) put(k, typeof set[k] === "string" ? set[k] : JSON.stringify(set[k]));
  location.reload();
}

/* ---------- 自動保存 ---------- */
let lastKey = "", lastBg = "", lastPrep = "", savedAt = 0, problem = null, box = [], busy = null;
function payload() {
  const A = window.YJ_APP, snap = A.snapshot();
  if (!snap.cat && !String(snap.q || "").trim() && !Object.keys(snap.sea || {}).length) return null;
  const full = A.seaComplete(), ben = full ? A.ben() : "";
  return { cat: snap.cat ? A.catName() : "", q: snap.q, sea: snap.sea, ben, hu: full ? A.hu(ben) : "", bian: full ? A.bian() : "", mv: [...snap.mv].sort(),
    lines: full ? [...snap.mv].sort().map((i) => ({ i, s: A.dxSent(i) })) : [], ai: { ...A.aic() }, sum: A.sum(), thread: snap.deepThread, bg: get(K.bg), done: snap.reached >= 4, snap };
}
const keyOf = (p) => p ? JSON.stringify({ ...p, snap: { ...p.snap, ts: 0 } }) : "";
function queue(path, body, tag, done) { box = box.filter((x) => x.tag !== tag || x.sending); box.push({ path, body, tag, done }); }
function capture() {
  if (stopped || !CASE) return;
  const p = payload(), key = keyOf(p);
  if (p && key !== lastKey) {
    lastKey = key;
    if (!CUR.sid) { CUR.sid = crypto.randomUUID(); put(K.cur, JSON.stringify(CUR)); }
    let report = "";
    if (p.done) try { report = window.YJ_APP.reportText(); } catch (e) {}
    queue("/api/records/session", { caseId: CASE.id, session: { id: CUR.sid, version: (document.querySelector("meta[name=yj-version]") || {}).content || "", ...p, report } }, "s" + CUR.sid);
  }
  const bg = get(K.bg), prep = get(K.prep);
  if (bg !== lastBg || prep !== lastPrep) {
    const b = { id: CASE.id };
    if (bg !== lastBg) b.bg = bg;
    if (prep !== lastPrep) b.prep = obj(prep);
    lastBg = bg; lastPrep = prep;
    queue("/api/records/case", b, "c" + Date.now());
  }
}
function drain() {
  if (busy) return busy;
  if (!box.length) return Promise.resolve(true);
  busy = (async () => {
    try {
      while (box.length) { const x = box[0]; x.sending = true; const done = await api("POST", x.path, x.body); if (x.body.session && x.body.session.id === CUR.sid) { CUR.at = done.updatedAt; put(K.cur, JSON.stringify(CUR)); } box = box.filter((y) => y !== x); savedAt = Date.now(); }
      problem = null; return true;
    } catch (e) { if (box[0]) box[0].sending = false; problem = e; return false; }
    finally { busy = null; chip(); }
  })();
  return busy;
}
async function settle() { capture(); while (box.length) if (!(await drain())) return false; return true; }
function tick() {
  if (stopped) return;
  capture(); drain();
  const s = JSON.stringify(settingsNow());
  if (s !== lastSettings) { const old = lastSettings; lastSettings = s; api("POST", "/api/settings", JSON.parse(s)).catch(() => { lastSettings = old; }); }
  chip();
}
function chip() {
  const c = $("yjrChip"); if (!c) return;
  c.classList.toggle("bad", !!problem);
  c.textContent = problem ? "⚠ 沒有保存：" + errMsg(problem) + "（按這裡重試）"
    : CASE ? "個案 " + CASE.code + (savedAt ? "・已保存 " + clock(savedAt) : "") : CUR.off ? "這次不保存" : payload() ? "這次還沒有保存" : "";
  c.hidden = !c.textContent;
}

/* ---------- 視窗 ---------- */
function open(html, label) {
  let m = $("yjrModal");
  if (!m) { m = document.createElement("div"); m.id = "yjrModal"; m.className = "modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); document.body.appendChild(m); m.onclick = (e) => { if (e.target === m) close(); }; }
  m.setAttribute("aria-label", label);
  m.innerHTML = '<div class="box yjr">' + html + "</div>"; m.classList.add("on");
  m.querySelectorAll("[data-x]").forEach((b) => (b.onclick = close));
  return m;
}
const close = () => { const m = $("yjrModal"); if (m) m.classList.remove("on"); };
const head = (t, back) => '<div class="yjr-top"><h2>' + t + "</h2><span class=\"yjr-btns\">" + (back ? '<button class="btn ghost sm" id="yjrBack">← 回上一頁</button> ' : "") + '<button class="btn ghost sm" data-x>關閉</button></span></div><p class="err" id="yjrErr" role="alert"></p>';
const say = (t) => { const e = $("yjrErr"), m = $("yjrModal"); if (!m || !m.classList.contains("on")) { alert(t); return; } if (e) { e.textContent = t; e.scrollIntoView({ block: "nearest" }); } };
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { say(errMsg(e)); } };
// 刪除類按鈕：按兩次才執行
function twice(b, fn) {
  const o = b.textContent; let armed = 0;
  b.onclick = () => { if (!armed) { armed = setTimeout(() => { armed = 0; b.textContent = o; b.classList.remove("danger"); }, 5000); b.textContent = "再按一次確認（無法復原）"; b.classList.add("danger"); return; } clearTimeout(armed); armed = 0; b.textContent = o; b.classList.remove("danger"); guard(fn)(); };
}

const blank = (code) => ({ v: 2, ts: Date.now(), page: "ask", resumePage: "ask", code, cat: "", q: "", sea: {}, mv: [] });
async function begin(c) {
  if (!(await settle())) { say("目前這次還沒保存成功，先不切換。" + errMsg(problem)); return; }
  const full = c ? await api("GET", "/api/records/case?id=" + c.id) : null;
  restart({ [K.cur]: full ? { caseId: full.id } : { off: 1 }, [K.bg]: full ? full.bg : "", [K.prep]: full ? full.prep : "", [K.ses]: blank(full ? full.code : "") });
}
// 把目前還沒保存的這一次，放進某位個案
async function attach(c) {
  const full = await api("GET", "/api/records/case?id=" + c.id);
  CASE = full; CUR = { caseId: full.id }; put(K.cur, JSON.stringify(CUR));
  put(K.prep, JSON.stringify(full.prep)); lastPrep = get(K.prep);
  lastBg = full.bg ? get(K.bg) : ""; lastKey = "";
  lockCode(); tick(); close();
}

/* 選擇個案 */
export const choose = guard(async (mode) => {
  const act = mode === "attach" ? attach : begin, client = isClient();
  const cases = client ? [] : (await api("GET", "/api/records")).cases;
  open(head(mode === "attach" ? "把這次存進哪位個案？" : "這次是誰的諮詢？") +
    '<label class="f" for="yjrNew">新個案代號（請用代號，不要用真實姓名）</label><div class="yjr-line"><input class="t" id="yjrNew" maxlength="40" placeholder="例如 A023"><button class="btn gold sm" id="yjrAdd">建立並開始</button></div>' +
    (cases.length ? '<label class="f" for="yjrFind">或選擇已有的個案</label><input class="t" id="yjrFind" placeholder="輸入代號尋找"><div class="yjr-pick" id="yjrPick"></div>' : "") +
    (mode === "attach" ? "" : '<div class="nav"><button class="btn ghost sm" id="yjrOff">這次不保存</button><span></span></div>'), "選擇個案");
  const add = guard(async () => act(await api("POST", "/api/records/case", { code: $("yjrNew").value })));
  $("yjrAdd").onclick = add; $("yjrNew").onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) add(); };
  if ($("yjrOff")) $("yjrOff").onclick = guard(() => begin(null));
  if (cases.length) {
    const draw = () => { const f = $("yjrFind").value.trim().toLowerCase();
      $("yjrPick").innerHTML = cases.filter((c) => c.code.toLowerCase().includes(f)).slice(0, 50).map((c) => '<button class="btn ghost sm" data-c="' + c.id + '">' + esc(c.code) + "<small>" + c.sessions.length + " 次" + (c.sessions[0] ? "・" + day(c.sessions[0].createdAt) : "") + "</small></button>").join("") || '<p class="stagehint">沒有符合的代號。</p>';
      $("yjrPick").querySelectorAll("[data-c]").forEach((b) => (b.onclick = guard(() => act({ id: b.dataset.c })))); };
    $("yjrFind").oninput = draw; draw();
  }
  $("yjrNew").focus();
});

/* 清單 */
const gname = (k) => { const g = window.YJ_APP.G[k]; return g ? g.n + " " + g.name : "—"; };
const path = (s) => s.ben ? gname(s.ben) + (s.bian && s.bian !== s.ben ? " → " + gname(s.bian) : "（無動爻）") : "尚未畫完本卦";
let filt = { t: "", cat: "", a: "", b: "" };
const showList = guard(async () => {
  if (isClient()) return;
  await settle();
  const d = await api("GET", "/api/records"), all = d.cases;
  const cats = [...new Set(all.flatMap((c) => c.sessions.map((s) => s.cat)).filter(Boolean))].sort();
  open(head("個案紀錄") + (d.broken.length ? '<p class="yjr-warn">有 ' + d.broken.length + " 個檔案毀損讀不出來，已保留原檔：" + esc(d.broken.join("、")) + "</p>" : "") +
    '<div class="yjr-filter"><input class="t" id="fT" aria-label="搜尋代號或問題" placeholder="搜尋代號或問題"><select class="t" id="fC" aria-label="問事分類"><option value="">全部分類</option>' + cats.map((c) => "<option>" + esc(c) + "</option>").join("") + '</select><label>從 <input class="t" type="date" id="fA"></label><label>到 <input class="t" type="date" id="fB"></label></div><div id="yjrList"></div>' +
    '<div class="yjr-foot"><div class="yjr-line"><button class="btn ghost sm" id="yjrExp">匯出備份</button><button class="btn ghost sm" id="yjrImp">匯入備份</button><input type="file" id="yjrFile" accept=".json,application/json" hidden><button class="btn ghost sm" id="yjrAll">刪除全部個案</button></div><p class="stagehint">紀錄存在這台電腦：' + esc(d.dir) + "<br>備份檔沒有加密，含有個案內容，請妥善保管。</p></div>", "個案紀錄");
  $("fT").value = filt.t; $("fC").value = filt.cat; $("fA").value = filt.a; $("fB").value = filt.b;
  const draw = () => {
    filt = { t: $("fT").value, cat: $("fC").value, a: $("fA").value, b: $("fB").value };
    const t = filt.t.trim().toLowerCase(), narrow = filt.cat || filt.a || filt.b, lo = filt.a ? new Date(filt.a + "T00:00").getTime() : 0, hi = filt.b ? new Date(filt.b + "T23:59:59.999").getTime() : Infinity;
    const rows = all.map((c) => { const hit = c.code.toLowerCase().includes(t); return { c, hit, ss: c.sessions.filter((s) => (hit || s.q.toLowerCase().includes(t)) && (!filt.cat || s.cat === filt.cat) && s.createdAt >= lo && s.createdAt <= hi) }; }).filter((r) => r.ss.length || (r.hit && !narrow));
    $("yjrList").innerHTML = rows.map(({ c, ss }) => '<button class="yjr-case" data-c="' + c.id + '"><b>' + esc(c.code) + "</b><span>" + (ss[0] ? day(ss[0].createdAt) + "　" + esc(ss[0].cat || "未分類") + "　" + esc(path(ss[0])) + "<br>" + esc(ss[0].q) : "還沒有諮詢紀錄") + "</span><small>" + ss.length + " 次</small></button>").join("") || '<p class="stagehint">' + (all.length ? "沒有符合條件的紀錄。" : "還沒有個案。從首頁開始一次諮詢，就會自動保存在這裡。") + "</p>";
    $("yjrList").querySelectorAll("[data-c]").forEach((b) => (b.onclick = () => showCase(b.dataset.c)));
  };
  ["fT", "fC", "fA", "fB"].forEach((i) => ($(i).oninput = draw)); draw();
  $("yjrExp").onclick = guard(async () => {
    const b = await api("GET", "/api/records/export"), a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: "application/json" })); a.download = "易理人生備份-" + day(Date.now()).replace(/\//g, "") + ".json";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  $("yjrImp").onclick = () => $("yjrFile").click();
  $("yjrFile").onchange = guard(async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    let j; try { j = JSON.parse(await f.text()); } catch (x) { throw { code: "bad_backup" }; }
    const r = await api("POST", "/api/records/import", j && typeof j === "object" ? j : {});
    await showList(); say("匯入完成：新增 " + r.added + " 位、合併 " + r.updated + " 位個案。");
  });
  twice($("yjrAll"), () => remove({ all: true }, true));
});
// 刪到目前正在進行的那一筆時，先停止自動保存，避免又寫回去
async function remove(body, current) {
  if (current) { stopped = true; if (busy) await busy; box = []; }
  try { await api("POST", "/api/records/delete", body); } catch (e) { stopped = false; lastKey = ""; throw e; }
  if (current) restart(); else try { localStorage.removeItem(K.cache); } catch (e) {}
}

/* 個案頁 */
const showCase = guard(async (id) => {
  const c = await api("GET", "/api/records/case?id=" + id), ss = [...c.sessions].sort((a, b) => b.createdAt - a.createdAt);
  const prep = Object.entries(c.prep).filter(([, l]) => Array.isArray(l) && l.length);
  open(head("個案 " + esc(c.code), 1) + '<div class="yjr-line"><button class="btn gold sm" id="cGo">再諮詢一次</button><button class="btn ghost sm" id="cCmp" disabled>比較勾選的兩次</button></div>' +
    (ss.map((s) => '<div class="yjr-ses"><input type="checkbox" data-k="' + s.id + '" aria-label="勾選比較 ' + day(s.createdAt) + '"><div><b>' + day(s.createdAt) + " " + clock(s.createdAt) + "</b>　" + esc(s.cat || "未分類") + "　" + esc(path(s)) + "<p>" + esc(s.q) + '</p></div><span><button class="btn ghost sm" data-v="' + s.id + '">查看</button><button class="btn ghost sm" data-r="' + s.id + '">接續</button><button class="btn ghost sm" data-d="' + s.id + '">刪除</button></span></div>').join("") || '<p class="stagehint">還沒有諮詢紀錄。</p>') +
    '<details class="fold"><summary>代號、背景摘要與準備事項</summary><div class="foldbody"><label class="f" for="cCode">個案代號</label><input class="t" id="cCode" maxlength="40" value="' + esc(c.code) + '"><label class="f" for="cBg">背景摘要</label><textarea class="t" id="cBg">' + esc(c.bg) + '</textarea><button class="btn gold sm" id="cSave">儲存</button>' +
    prep.map(([k, l]) => '<h4>我的準備・' + esc(k) + "</h4><ul>" + l.map((x) => "<li>" + (x.done ? "✓ " : "□ ") + esc(x.t) + "</li>").join("") + "</ul>").join("") + '</div></details><div class="yjr-foot"><button class="btn ghost sm" id="cDel">刪除這位個案</button></div>', "個案 " + c.code);
  const m = $("yjrModal"), of = (x) => ss.find((s) => s.id === x), again = () => showCase(id);
  $("yjrBack").onclick = showList; $("cGo").onclick = guard(() => begin(c));
  const picked = () => [...m.querySelectorAll("[data-k]:checked")].map((x) => of(x.dataset.k)).sort((a, b) => a.createdAt - b.createdAt);
  m.querySelectorAll("[data-k]").forEach((x) => (x.onchange = () => { if (picked().length > 2) x.checked = false; $("cCmp").disabled = picked().length !== 2; }));
  $("cCmp").onclick = () => { const two = picked(); open(head("個案 " + esc(c.code) + "・兩次比較", 1) + '<div class="yjr-two">' + two.map((s) => "<div>" + sesHTML(s) + "</div>").join("") + "</div>", "兩次比較"); $("yjrBack").onclick = again; };
  m.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => { open(head("個案 " + esc(c.code) + "・" + day(of(b.dataset.v).createdAt), 1) + sesHTML(of(b.dataset.v)), "諮詢紀錄"); $("yjrBack").onclick = again; }));
  m.querySelectorAll("[data-r]").forEach((b) => (b.onclick = guard(async () => {
    if (!(await settle())) return say("目前這次還沒保存成功，先不切換。" + errMsg(problem));
    const s = of(b.dataset.r); restart({ [K.cur]: { caseId: c.id, sid: s.id }, [K.bg]: s.bg || "", [K.prep]: c.prep, [K.ses]: { ...s.snap, ts: Date.now(), code: c.code }, [K.resume]: { ai: s.ai || {}, sum: s.sum || null } });
  })));
  m.querySelectorAll("[data-d]").forEach((b) => twice(b, async () => { await remove({ caseId: id, sessionId: b.dataset.d }, b.dataset.d === CUR.sid); if (!stopped) again(); }));
  twice($("cDel"), async () => { await remove({ caseId: id }, !!CASE && CASE.id === id); if (!stopped) showList(); });
  $("cSave").onclick = guard(async () => {
    const n = await api("POST", "/api/records/case", { id, code: $("cCode").value, bg: $("cBg").value });
    if (CASE && CASE.id === id) { CASE.code = n.code; if ($("yjBg")) $("yjBg").value = n.bg; put(K.bg, n.bg); lastBg = n.bg; lockCode(); chip(); }
    await showCase(id); say("已儲存。");
  });
});
const AI_T = [["benread", "本卦・現在狀態"], ["hu", "互卦・處境模式"], ["bian", "變卦・行動方案"]];
function sesHTML(s) {
  const A = window.YJ_APP, card = (t, k) => A.G[k] ? "<figure><img src=\"assets/" + A.G[k].n + '.webp" alt=""><figcaption>' + t + "<br><b>" + esc(gname(k)) + "</b></figcaption></figure>" : "";
  const sea = Object.entries(s.sea || {}).map(([k, v]) => k + "＝" + v).join("、"), ai = s.ai || {}, txt = (t) => A.fmt(String(t));
  return '<div class="yjr-view"><p><b>' + day(s.createdAt) + "</b>　" + esc(s.cat || "未分類") + "　" + esc(sea) + '</p><p class="yjr-q">' + esc(s.q) + '</p><div class="yjr-cards">' + card("本卦", s.ben) + card("互卦", s.hu) + card("變卦", s.bian) + "</div>" +
    (Array.isArray(s.lines) && s.lines.length ? "<h4>個案確認的動爻</h4><ul>" + s.lines.map((l) => "<li><b>" + esc(A.POS[l.i]) + "爻</b>　" + esc(l.s) + "</li>").join("") + "</ul>" : "") + (s.bg ? "<h4>當時的背景摘要</h4><p>" + esc(s.bg) + "</p>" : "") +
    AI_T.filter(([k]) => ai[k]).map(([k, t]) => "<details open><summary>" + t + "</summary>" + txt(ai[k]) + "</details>").join("") +
    (Array.isArray(s.thread) && s.thread.length ? "<h4>繼續追問</h4>" + s.thread.map((x) => "<p><b>問：</b>" + esc(x.q) + "</p>" + txt(x.a || "")).join("") : "") + (s.report ? '<details><summary>完整報告文字</summary><div class="yjr-report">' + esc(s.report) + "</div></details>" : "") + "</div>";
}

/* ---------- 掛上畫面 ---------- */
function lockCode() { const c = $("code"); if (!c) return; if (CASE) { c.value = CASE.code; window.YJ_APP.st.code = CASE.code; } c.readOnly = !!CASE; }
export function mountRecords() {
  if (!ON) return;
  const btn = (id, cls, text, fn) => { const b = document.createElement("button"); b.type = "button"; b.id = id; b.className = cls + " yjr-hide"; b.textContent = text; b.onclick = fn; return b; };
  $("startBtn").insertAdjacentElement("afterend", btn("yjrHome", "btn ghost", "個案紀錄", showList));
  const top = btn("yjrTop", "gear", "", showList); top.title = "個案紀錄"; top.setAttribute("aria-label", "個案紀錄");
  top.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg><span>紀錄</span>'; $("clientBtn").insertAdjacentElement("beforebegin", top);
  $("newq").insertAdjacentElement("afterend", btn("yjrNext", "btn ghost sm", "換下一位個案", () => choose("new")));
  const c = btn("yjrChip", "yjr-chip", "", () => { if (problem) tick(); else if (CASE) showCase(CASE.id); else choose("attach"); }); $("clientBtn").parentElement.prepend(c);
  $("privDel").textContent = "備份或刪除個案紀錄";
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("button"); if (!t) return;
    if (t.id === "startBtn" || t.id === "privDel") { e.preventDefault(); e.stopImmediatePropagation(); $("modal").classList.remove("on"); if (t.id === "startBtn") choose("new"); else showList(); }
    // 換新議題：同一位個案，先存好這一次，再開新的一筆
    else if (t.id === "newq") { capture(); if (CASE) { CUR = { caseId: CASE.id }; put(K.cur, JSON.stringify(CUR)); lastKey = ""; } drain(); }
    else if (t.id === "clientBtn") close();
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  window.onbeforeunload = (e) => { capture(); if (box.length) { drain(); if (problem) e.preventDefault(); } };
  lastBg = get(K.bg); lastPrep = get(K.prep);
  if (resumed) lastKey = keyOf(payload());
  lockCode(); tick(); setInterval(tick, 1500);
}
