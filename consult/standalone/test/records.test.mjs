import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openStore } from "../launcher/records.mjs";
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "yili-rec-"));
const sess = (id, x = {}) => ({ id, cat: "工作發展", q: "想轉職", ben: "111111", bian: "011111", ...x });
const code = (c) => (e) => e.code === c;

test("重新開啟後個案與紀錄都還在，建立時間不變", () => {
  const d = tmp(), a = openStore(d), c = a.saveCase({ code: "A001", bg: "背景" });
  a.saveSession(c.id, sess("sess-0001"));
  const t = a.getCase(c.id).sessions[0].createdAt;
  a.saveSession(c.id, sess("sess-0001", { q: "改過" }));
  const got = openStore(d).getCase(c.id);
  assert.equal(got.bg, "背景"); assert.equal(got.sessions.length, 1);
  assert.equal(got.sessions[0].q, "改過"); assert.equal(got.sessions[0].createdAt, t);
  assert.ok(!fs.readdirSync(path.join(d, "個案")).some((f) => f.endsWith(".tmp")));
});
test("代號必填、不可重複（不分大小寫與全形）", () => {
  const s = openStore(tmp()); const a = s.saveCase({ code: "A001" });
  assert.throws(() => s.saveCase({ code: " " }), code("no_code"));
  assert.throws(() => s.saveCase({ code: "ａ001" }), code("code_taken"));
  assert.equal(s.saveCase({ id: a.id, code: "a001" }).code, "a001");
});
test("只改背景不會動到諮詢紀錄；編號不能跳出資料夾", () => {
  const s = openStore(tmp()), c = s.saveCase({ code: "A" }); s.saveSession(c.id, sess("sess-0001"));
  s.saveCase({ id: c.id, bg: "新" }); assert.equal(s.getCase(c.id).sessions.length, 1);
  assert.throws(() => s.getCase("../../etc/passwd"), code("bad_id"));
  assert.throws(() => s.deleteCase("../設定"), code("bad_id"));
});
test("一個檔案毀損時，其他個案照常，毀損檔保留", () => {
  const d = tmp(), s = openStore(d), a = s.saveCase({ code: "A" }), b = s.saveCase({ code: "B" });
  const f = path.join(d, "個案", a.id + ".json"); fs.writeFileSync(f, "{壞掉");
  const l = s.list(); assert.deepEqual(l.cases.map((c) => c.id), [b.id]); assert.equal(l.broken.length, 1);
  assert.throws(() => s.saveSession(a.id, sess("sess-0001")), code("broken"));
  assert.equal(fs.readFileSync(f, "utf8"), "{壞掉");
});
test("備份可在空白環境還原，內容一致", () => {
  const a = openStore(tmp()), c = a.saveCase({ code: "甲", bg: "背景", prep: { 工作發展: [{ t: "作品集", done: true }] } });
  a.saveSession(c.id, sess("sess-0001", { ai: { hu: "解讀" } }));
  const b = openStore(tmp()); assert.deepEqual(b.importAll(JSON.parse(JSON.stringify(a.exportAll()))), { added: 1, updated: 0 });
  assert.deepEqual(b.getCase(c.id), a.getCase(c.id));
});
test("匯入不覆蓋較新的紀錄，代號相同但不同人會改名", () => {
  const a = openStore(tmp()), c = a.saveCase({ code: "甲" }); a.saveSession(c.id, sess("sess-0001", { q: "舊" }));
  const old = JSON.parse(JSON.stringify(a.exportAll())); old.cases[0].updatedAt -= 5000; old.cases[0].sessions[0].updatedAt -= 5000;
  a.saveSession(c.id, sess("sess-0001", { q: "新" })); a.importAll(old);
  assert.equal(a.getCase(c.id).sessions[0].q, "新");
  const b = openStore(tmp()); b.saveCase({ code: "甲" }); b.importAll(old);
  assert.deepEqual(b.list().cases.map((x) => x.code).sort(), ["甲", "甲（匯入）"].sort());
});
test("損壞的備份被拒絕，原資料不變", () => {
  const s = openStore(tmp()); s.saveCase({ code: "甲" }); const before = JSON.stringify(s.list());
  const good = JSON.parse(JSON.stringify(s.exportAll().cases[0]));
  for (const b of [null, {}, { app: "yili-rensheng", kind: "case-backup", v: 1, cases: [{ ...good, id: "new-case-01", code: "乙" }, { id: "../x", code: "x", sessions: [] }] }])
    assert.throws(() => s.importAll(b), code("bad_backup"));
  assert.equal(JSON.stringify(s.list()), before);
});
test("刪除單次、單一個案、全部；設定保留", () => {
  const s = openStore(tmp()), a = s.saveCase({ code: "A" }), b = s.saveCase({ code: "B" }); s.saveCase({ code: "C" });
  s.saveSettings({ cfg: { name: "輝哥" } });
  s.saveSession(a.id, sess("sess-0001")); s.saveSession(a.id, sess("sess-0002")); s.deleteSession(a.id, "sess-0001");
  assert.deepEqual(s.getCase(a.id).sessions.map((x) => x.id), ["sess-0002"]);
  s.deleteCase(b.id); assert.equal(s.list().cases.length, 2);
  s.deleteAll(); assert.equal(s.list().cases.length, 0); assert.equal(s.getSettings().cfg.name, "輝哥");
});
test("AI 金鑰不會寫進檔案", () => {
  const d = tmp(), s = openStore(d); s.saveSettings({ cfg: { name: "x", key: "sk-1" }, ai: { provider: "claude", key: "sk-2" }, other: "sk-3" });
  assert.ok(!fs.readFileSync(path.join(d, "設定.json"), "utf8").includes("sk-"));
});
