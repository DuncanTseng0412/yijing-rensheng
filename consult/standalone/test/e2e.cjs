// 端對端測試：node test/e2e.cjs（需要 Playwright 與先 npm run build）。AI 用假的 gemini 指令，提示詞會記到檔案
const { chromium } = require(process.env.PW || "playwright"), WIN = process.platform === "win32"; // Windows 用已安裝的 Chrome；Playwright 裝在別處時用 PW 指定
const { spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert/strict");
const ROOT = path.join(__dirname, ".."), T = fs.mkdtempSync(path.join(os.tmpdir(), "yili-e2e-")), SHOT = process.env.SHOT_DIR;
const DATA = path.join(T, "data"), LOG = path.join(T, "prompts.log"), BIN = path.join(T, "bin"), PORT = "39200";
fs.mkdirSync(BIN); fs.writeFileSync(LOG, "");
if (WIN) fs.writeFileSync(path.join(BIN, "gemini.cmd"), `@"${process.execPath}" "%~dp0gemini.js" %*\r\n`);
fs.writeFileSync(path.join(BIN, WIN ? "gemini.js" : "gemini"), `${WIN ? "" : "#!" + process.execPath}
let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{require("fs").appendFileSync(${JSON.stringify(LOG)},s+"\\n=====\\n");process.stdout.write("【現在的處境】模擬解讀內容。\\n【諮詢師建議】模擬建議。")});`, { mode: 0o755 });
async function start(...args) {
  const state = path.join(T, "state.json"); fs.rmSync(state, { force: true });
  const c = spawn(process.execPath, [path.join(ROOT, "launcher/server.mjs"), ...args], { env: { ...process.env, PATH: WIN ? BIN + ";" + process.env.SystemRoot + "\\System32" : BIN + ":/usr/bin:/bin", YILI_NO_OPEN: "1", YILI_STATE_FILE: state, YILI_DATA_DIR: DATA, YILI_PORT: PORT }, stdio: "ignore" });
  process.once("exit", () => c.kill()); // 中途失敗也不留下伺服器佔住連線埠
  while (!fs.existsSync(state)) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 100));
  return { ...JSON.parse(fs.readFileSync(state, "utf8")), stop: () => new Promise((r) => { c.once("exit", r); c.kill(); }) };
}
const cases = () => fs.existsSync(path.join(DATA, "個案")) ? fs.readdirSync(path.join(DATA, "個案")).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(DATA, "個案", f), "utf8"))) : [];
const byCode = (c) => cases().find((x) => x.code === c);
const until = async (fn, what) => { for (let i = 0; i < 100; i++) { try { if (fn()) return; } catch (e) {} await new Promise((r) => setTimeout(r, 100)); } throw new Error("等不到：" + what); };
let n = 0; const step = (t) => console.log("ok " + ++n + " - " + t);

(async () => {
  let s = await start(); const b = await chromium.launch(WIN ? { channel: "chrome" } : {}), ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true });
  const errors = []; const page = async (u, sel = "#yjrHome") => { const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message)); await p.goto(u); await p.waitForSelector(sel); return p; };
  const shot = async (p, name) => { if (SHOT) await p.screenshot({ path: path.join(SHOT, name + ".png") }); };
  const newCase = async (p, code) => { await p.fill("#yjrNew", code); await Promise.all([p.waitForNavigation(), p.click("#yjrAdd")]); await p.waitForSelector("#yjrChip"); const ok = p.locator("#privOk"); if (await ok.count()) await ok.click(); };
  const ask = async (p, q, bg) => { await p.click("#cats .chip >> nth=0"); await p.waitForSelector("#q", { state: "visible" }); await p.fill("#q", q); if (bg) await p.fill("#yjBg", bg); await p.click("#toDraw"); };
  const draw = async (p, ss) => { for (const [k, v] of Object.entries(ss)) { await p.waitForSelector(`.layer[data-k="${k}"] .sea[data-s="${v}"]`, { state: "visible" }); await p.click(`.layer[data-k="${k}"] .sea[data-s="${v}"]`); await p.waitForTimeout(700); } };
  // 頁首要維持一行、按鈕不互相蓋住；解讀要在第一屏看得到
  const fit = (p) => p.evaluate(() => { const vis = (q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length); const hit = (q) => { const r = vis(q).map((e) => [e.id || e.textContent.trim(), e.getBoundingClientRect()]); const bad = []; r.forEach(([n, a], i) => { if (a.left < -1 || a.right > innerWidth + 1) bad.push(n + " 超出畫面"); r.slice(i + 1).forEach(([m, c]) => { if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) bad.push(n + "×" + m); }); }); return bad; };
    return { head: document.querySelector("header").offsetHeight, nav: document.querySelector("#readNav").offsetHeight, ai: Math.round(document.querySelector("#readbox .ai")?.getBoundingClientRect().top || 0), bad: [...hit("header .brand, header .steps span, header .yjr-chip, header .gear"), ...hit("#readNav > .btn, #readEnd > .btn"), ...hit("#tabs button"), ...vis("#readNav .btn, #tabs button, header .gear").filter((e) => { const r = document.createRange(); r.selectNodeContents(e); const c = r.getBoundingClientRect(), q = e.getBoundingClientRect(); return c.left < q.left || c.right > q.right; }).map((e) => (e.id || e.textContent) + " 文字被裁切")] }; });
  let p = await page(s.url);

  await shot(p, "1-home"); await p.click("#startBtn"); await shot(p, "2-choose"); await newCase(p, "A001");
  assert.equal(await p.inputValue("#code"), "A001");
  await ask(p, "甲的問題：想轉職", "甲的秘密背景"); await draw(p, { 人: "冬", 地: "春", 天: "夏" });
  await p.evaluate(() => go("aware")); await p.waitForTimeout(500);
  await p.evaluate(() => { Object.assign(window.YJ_APP.st.dx.lines[0], { ans: "turn", fact: "上週剛公告", status: "move" }); go("read"); });
  await p.evaluate(() => window.YJ_PREP.save([{ t: "甲的準備事項", done: false }]));
  await until(() => { const x = byCode("A001"); return x.sessions[0].ai.benread && x.sessions[0].ai.bian && x.prep["工作發展"]; }, "自動保存");
  let a = byCode("A001"); assert.equal(a.bg, "甲的秘密背景"); assert.equal(a.sessions.length, 1); assert.deepEqual(a.sessions[0].mv, [0]); assert.notEqual(a.sessions[0].ben, a.sessions[0].bian);
  assert.ok(a.sessions[0].report.includes("甲的問題")); await p.waitForTimeout(300); await shot(p, "3-read"); step("諮詢自動保存：問題、背景、準備、動爻、解讀、報告");

  for (const [w, h] of [[360, 740], [390, 844], [820, 1180], [1024, 768], [1180, 820], [1280, 720], [1366, 768], [1440, 900], [1920, 1080]]) for (const tab of ["ben", "sum"]) {
    await p.setViewportSize({ width: w, height: h }); await p.click(`#tabs [data-t="${tab}"]`); await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await p.waitForTimeout(150); const m = await fit(p); if (SHOT) await shot(p, `size-${w}-${tab}`);
    assert.deepEqual(m.bad, [], `${w}×${h} ${tab}`); assert.ok(m.head <= (w < 701 ? 150 : 74), `${w} 頁首 ${m.head}`); assert.ok(m.nav <= 90, `${w} 頁尾 ${m.nav}`); if (tab === "ben") assert.ok(m.ai > 0 && m.ai < h * 0.75, `${w} 解讀位置 ${m.ai}`);
  }
  await p.setViewportSize({ width: 1280, height: 860 }); step("九種螢幕大小：頁首一行、按鈕不重疊、解讀在第一屏");
  await p.click('#tabs [data-t="ben"]'); for (const x of ["互卦", "變卦", "總覽"]) { assert.ok((await p.locator("#readNext").innerText()).includes(x)); await p.click("#readNext"); } assert.ok(await p.locator("#readEnd #deepBtn").isVisible()); assert.ok(!(await p.locator("#newq").isVisible())); await p.click("#readBack"); assert.equal(await p.locator("#tabs .on").getAttribute("data-t"), "bian"); step("主按鈕依序帶到總覽，回上一段也正確");

  const kept = () => { const { ai, sum, report, mv, thread } = byCode("A001").sessions[0]; return { ai, sum, report, mv, thread }; }, before = kept(); await p.evaluate(() => localStorage.removeItem("yjrs-ai-v1")); // 沒有解讀快取也要保得住
  await p.close(); await s.stop(); s = await start(); p = await page(s.url, "#yjrTop"); await p.waitForTimeout(3500); assert.ok(before.ai.bian); assert.deepEqual(kept(), before);
  await p.click('#tabs [data-t="bian"]'); await p.waitForTimeout(2000); assert.deepEqual(kept().ai, before.ai); step("諮詢到一半關掉再開：已存的解讀與報告不會被蓋掉");

  await p.click("#readMoreBtn"); await p.click("#newq"); await p.waitForTimeout(200); await ask(p, "甲的第二個問題"); await until(() => byCode("A001").sessions.length === 2, "換新議題成為第二筆");
  assert.equal(byCode("A001").sessions[0].q, "甲的問題：想轉職"); assert.ok(byCode("A001").sessions[0].ai.bian); step("換新議題：同一位個案新增一筆，前一筆完整保留");

  fs.writeFileSync(LOG, ""); await p.evaluate(() => go("read")); await p.evaluate(() => document.getElementById("yjrNext").click()); await p.waitForSelector("#yjrNew"); await newCase(p, "B002");
  assert.equal(await p.inputValue("#yjBg"), ""); await ask(p, "乙的問題"); await draw(p, { 人: "夏", 地: "夏", 天: "夏" }); await p.evaluate(() => go("read"));
  await until(() => byCode("B002").sessions[0].ai.bian, "乙的解讀"); await p.click("#readMoreBtn"); await p.click("#deepBtn"); await p.fill("#deepQ", "乙的追問"); await p.click("#deepGo"); await until(() => fs.readFileSync(LOG, "utf8").includes("乙的追問"), "追問");
  assert.ok(!/甲的/.test(fs.readFileSync(LOG, "utf8"))); step("換下一位個案：甲的背景、準備、問題都沒有進入乙的提示詞"); await p.click("#deepClose");

  await p.evaluate(() => { document.getElementById("sName").value = "測試師"; document.getElementById("sSave").click(); }); await until(() => JSON.parse(fs.readFileSync(path.join(DATA, "設定.json"), "utf8")).cfg.name === "測試師", "設定存檔");
  await s.stop(); await p.waitForTimeout(200); await p.evaluate(() => (window.YJ_APP.st.q = document.getElementById("q").value = "乙的問題（改）")); await p.waitForFunction(() => /沒有保存/.test(document.getElementById("yjrChip").textContent)); await shot(p, "4-error"); step("保存失敗時畫面明確提示");
  p.on("dialog", (d) => d.accept()); await p.close(); await ctx.clearCookies(); s = await start();
  const ctx2 = await b.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true }); p = await ctx2.newPage(); p.on("pageerror", (e) => errors.push(e.message)); await p.goto(s.url); await p.waitForSelector("#yjrHome");
  await p.evaluate(() => document.getElementById("gear").click()); assert.equal(await p.inputValue("#sName"), "測試師"); await p.click("#sCancel");
  await p.click("#yjrHome"); await p.waitForSelector(".yjr-case"); assert.equal(await p.locator(".yjr-case").count(), 2); await shot(p, "5-list"); step("重新啟動並換一個全新的瀏覽器：個案、紀錄、設定都在");

  await p.fill("#fT", "a001"); assert.equal(await p.locator(".yjr-case").count(), 1); await p.fill("#fT", "乙的"); assert.equal(await p.locator(".yjr-case b").innerText(), "B002"); await p.fill("#fT", ""); await p.fill("#fA", "2099-01-01"); assert.equal(await p.locator(".yjr-case").count(), 0); await p.fill("#fA", ""); step("可依代號、問題、日期搜尋");
  await p.click('.yjr-case:has-text("A001")'); await p.waitForSelector("#cCmp"); await shot(p, "6-case"); for (const i of [0, 1]) await p.locator("[data-k]").nth(i).check(); await p.click("#cCmp"); assert.equal(await p.locator(".yjr-two .yjr-view").count(), 2); await p.waitForTimeout(400); await shot(p, "7-compare"); step("並排比較兩次"); await p.click("#yjrBack");

  const calls = fs.readFileSync(LOG, "utf8").length; await p.waitForSelector("[data-r]"); await Promise.all([p.waitForNavigation(), p.locator("[data-r]").nth(1).click()]); await p.waitForSelector("#yjrChip:not([hidden])"); await p.waitForTimeout(2500);
  assert.equal(await p.evaluate(() => window.YJ_APP.st.q), "甲的問題：想轉職"); assert.deepEqual(await p.evaluate(() => [...window.YJ_APP.st.mv]), [0]); assert.ok((await p.locator("#readbox").innerText()).includes("模擬解讀內容"));
  const extra = fs.readFileSync(LOG, "utf8").slice(calls); assert.ok(!extra.includes("本卦：現在的處境") , "接續時重新要了解讀"); assert.equal(byCode("A001").sessions.length, 2); step("接續舊紀錄：動爻與當時的解讀都帶回，不重新產生");

  await p.click("#clientBtn"); for (const id of ["yjrChip", "yjrTop"]) assert.ok(!(await p.locator("#" + id).isVisible())); await p.evaluate(() => go("home")); assert.ok(!(await p.locator("#yjrHome").isVisible())); await p.click("#startBtn"); assert.ok(!(await p.locator("#yjrModal").innerText()).includes("B002")); step("個案展示模式看不到其他個案"); await p.click("[data-x]"); await p.click("#clientBtn");

  await p.click("#yjrTop"); await p.waitForSelector("#yjrExp"); const [d] = await Promise.all([p.waitForEvent("download"), p.click("#yjrExp")]); const bk = path.join(T, "bk.json"); await d.saveAs(bk);
  await p.click("#yjrAll"); assert.equal(cases().length, 2); await Promise.all([p.waitForNavigation(), p.click("#yjrAll")]); await p.waitForTimeout(2500); assert.equal(cases().length, 0); step("刪除全部要按兩次，刪除後不會又被自動保存寫回");
  await p.click("#yjrTop"); await p.waitForSelector("#yjrFile", { state: "attached" }); const bad = path.join(T, "bad.json"); fs.writeFileSync(bad, "{}"); await p.setInputFiles("#yjrFile", bad); await p.waitForFunction(() => /不是易理人生/.test(document.getElementById("yjrErr").textContent)); await p.setInputFiles("#yjrFile", bk); await until(() => cases().length === 2, "匯入"); assert.equal(byCode("A001").sessions.length, 2); step("壞掉的備份被拒絕，正確的備份可還原");

  await s.stop(); s = await start("--lan"); const local = await ctx2.newPage(); await local.goto(s.url); await local.waitForSelector("#yjrHome"); if (s.lan.length) { const m = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); m.on("pageerror", (e) => errors.push(e.message)); await m.goto(s.lan[0]); await m.waitForSelector("#startBtn"); assert.equal(await m.locator("#yjrHome").count(), 0); await m.click("#startBtn"); assert.ok(await m.locator("#p-ask").isVisible()); step("手機連線：照常諮詢，沒有個案紀錄；電腦端仍可用"); }
  assert.deepEqual(errors, []); await b.close(); await s.stop(); console.log("全部通過");
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
