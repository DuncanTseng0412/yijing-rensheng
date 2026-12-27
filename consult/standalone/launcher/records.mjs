// 易理人生・個案紀錄（存成這台電腦上的檔案）
// 位置：使用者資料夾下的「易理人生紀錄」。不放「文件」，因為 Windows 的「文件」常被 OneDrive 同步到雲端。
//   個案/<編號>.json   一位個案一個檔（背景摘要、我的準備、歷次諮詢）
//   設定.json          一般設定（不含 AI 金鑰）
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

export const DEFAULT_DIR = process.env.YILI_DATA_DIR || path.join(os.homedir(), "易理人生紀錄");
const APP = "yili-rensheng", KIND = "case-backup";
const ID = /^[A-Za-z0-9-]{8,64}$/;
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const str = (x, max = 20000) => (typeof x === "string" ? x.slice(0, max) : "");
const codeKey = (c) => c.normalize("NFKC").trim().toLowerCase();

export function fail(code, message) { const e = new Error(message || code); e.code = code; return e; }

// 先寫暫存檔再取代，避免寫到一半關機而毀損
function writeJSON(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + "." + crypto.randomBytes(4).toString("hex") + ".tmp";
  try {
    fs.writeFileSync(tmp, JSON.stringify(data), "utf8");
    for (let i = 0; ; i++) {
      try { fs.renameSync(tmp, file); return; }
      catch (e) { // Windows 防毒軟體可能短暫鎖住檔案
        if (i >= 5 || !["EPERM", "EACCES", "EBUSY"].includes(e.code)) throw e;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40);
      }
    }
  } catch (e) { try { fs.rmSync(tmp, { force: true }); } catch (x) {} throw e; }
}

function cleanSession(s, now) {
  if (!isObj(s) || !ID.test(s.id || "")) throw fail("bad_session");
  return { ...s, createdAt: Number(s.createdAt) || now, updatedAt: Number(s.updatedAt) || now };
}
function cleanCase(c, now) {
  if (!isObj(c) || !ID.test(c.id || "") || !str(c.code).trim() || !Array.isArray(c.sessions)) throw fail("bad_case");
  return {
    v: 1, id: c.id, code: str(c.code, 40).trim(), bg: str(c.bg), prep: isObj(c.prep) ? c.prep : {},
    createdAt: Number(c.createdAt) || now, updatedAt: Number(c.updatedAt) || now,
    sessions: c.sessions.map((s) => cleanSession(s, now)),
  };
}

export function openStore(dir = DEFAULT_DIR) {
  const CASES = path.join(dir, "個案"), SETTINGS = path.join(dir, "設定.json");
  const fileOf = (id) => { if (!ID.test(id || "")) throw fail("bad_id"); return path.join(CASES, id + ".json"); };
  function readCase(id) {
    const f = fileOf(id);
    if (!fs.existsSync(f)) throw fail("not_found");
    let raw;
    try { raw = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { throw fail("broken"); }
    try { return cleanCase(raw, 0); } catch (e) { throw fail("broken"); }
  }
  function readAll() {
    const cases = [], broken = [];
    if (!fs.existsSync(CASES)) return { cases, broken };
    for (const f of fs.readdirSync(CASES)) {
      if (!f.endsWith(".json")) continue;
      try { cases.push(readCase(f.slice(0, -5))); } catch (e) { broken.push(f); }
    }
    return { cases, broken };
  }
  function assertCodeFree(code, exceptId) {
    if (readAll().cases.some((c) => c.id !== exceptId && codeKey(c.code) === codeKey(code))) throw fail("code_taken");
  }
  const brief = (s) => ({ id: s.id, createdAt: s.createdAt, updatedAt: s.updatedAt, cat: str(s.cat, 60), q: str(s.q, 200), ben: str(s.ben, 6), bian: str(s.bian, 6), done: !!s.done });

  return {
    dir,
    list() {
      const { cases, broken } = readAll();
      return {
        broken,
        cases: cases.map((c) => ({ id: c.id, code: c.code, createdAt: c.createdAt, updatedAt: c.updatedAt, sessions: c.sessions.map(brief).sort((a, b) => b.createdAt - a.createdAt) }))
          .sort((a, b) => b.updatedAt - a.updatedAt),
      };
    },
    getCase: readCase,
    // 沒有 id 就新增；有 id 就只改傳進來的欄位
    saveCase(p) {
      if (!isObj(p)) throw fail("bad_case");
      const now = Date.now();
      const c = p.id ? readCase(p.id) : { v: 1, id: crypto.randomUUID(), code: "", bg: "", prep: {}, createdAt: now, updatedAt: now, sessions: [] };
      if (!p.id || typeof p.code === "string") {
        const code = str(p.code, 40).trim();
        if (!code) throw fail("no_code");
        assertCodeFree(code, c.id);
        c.code = code;
      }
      if (typeof p.bg === "string") c.bg = str(p.bg);
      if (isObj(p.prep)) c.prep = p.prep;
      c.updatedAt = now;
      writeJSON(fileOf(c.id), c);
      return c;
    },
    saveSession(caseId, s) {
      const c = readCase(caseId), now = Date.now();
      const i = c.sessions.findIndex((x) => x.id === (s && s.id));
      const next = cleanSession({ ...s, createdAt: i >= 0 ? c.sessions[i].createdAt : now, updatedAt: now }, now);
      if (i >= 0) c.sessions[i] = next; else c.sessions.push(next);
      c.updatedAt = now;
      writeJSON(fileOf(caseId), c);
      return { id: next.id, updatedAt: now };
    },
    deleteSession(caseId, sid) {
      const c = readCase(caseId), n = c.sessions.length;
      c.sessions = c.sessions.filter((s) => s.id !== sid);
      if (c.sessions.length === n) throw fail("not_found");
      c.updatedAt = Date.now();
      writeJSON(fileOf(caseId), c);
    },
    deleteCase(id) { const f = fileOf(id); if (!fs.existsSync(f)) throw fail("not_found"); fs.rmSync(f); },
    deleteAll() { fs.rmSync(CASES, { recursive: true, force: true }); },
    exportAll() { return { app: APP, kind: KIND, v: 1, exportedAt: Date.now(), ...readAll() }; },
    // 全部檢查過才寫入；同一筆紀錄保留較新的
    importAll(b) {
      if (!isObj(b) || b.app !== APP || b.kind !== KIND || b.v !== 1 || !Array.isArray(b.cases)) throw fail("bad_backup");
      let incoming;
      try { incoming = b.cases.map((c) => cleanCase(c, Date.now())); } catch (e) { throw fail("bad_backup"); }
      if (new Set(incoming.map((c) => c.id)).size !== incoming.length) throw fail("bad_backup");
      const have = readAll();
      if (incoming.some((c) => have.broken.includes(c.id + ".json"))) throw fail("broken");
      const mine = new Map(have.cases.map((c) => [c.id, c])), out = [];
      let added = 0, updated = 0;
      for (const c of incoming) {
        const old = mine.get(c.id);
        const m = old ? { ...(c.updatedAt > old.updatedAt ? c : old) } : { ...c };
        if (old) {
          const ss = new Map(old.sessions.map((s) => [s.id, s]));
          for (const s of c.sessions) { const o = ss.get(s.id); if (!o || s.updatedAt > o.updatedAt) ss.set(s.id, s); }
          m.sessions = [...ss.values()];
          updated++;
        } else added++;
        const taken = (x) => [...mine.values()].some((o) => o.id !== m.id && codeKey(o.code) === codeKey(x));
        const base = m.code.slice(0, 32);
        for (let i = 1; taken(m.code); i++) m.code = base + "（匯入" + (i > 1 ? i : "") + "）";
        mine.set(m.id, m); out.push(m);
      }
      for (const m of out) writeJSON(fileOf(m.id), m);
      return { added, updated };
    },
    getSettings() { try { const s = JSON.parse(fs.readFileSync(SETTINGS, "utf8")); return isObj(s) ? s : {}; } catch (e) { return {}; } },
    // 只收認得的欄位，金鑰即使傳進來也不會存
    saveSettings(s) {
      const o = {};
      for (const k of ["cfg", "ai"]) if (isObj(s && s[k])) o[k] = { ...s[k] };
      if (o.cfg) delete o.cfg.key;
      if (o.ai) delete o.ai.key;
      if (s && s.privOk) o.privOk = true;
      writeJSON(SETTINGS, o);
      return o;
    },
  };
}
