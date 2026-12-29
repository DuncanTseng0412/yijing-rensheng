// 重拍《快速上手》截圖：先在 consult/standalone 執行 npm run build，再執行 node docs/快速上手/shots.cjs（需要 Playwright；Windows 用已安裝的 Chrome，Playwright 裝在別處時用 PW 指定資料夾，OUT 可指定輸出資料夾）
// AI 用假的 claude 指令回示範文字，不會連網，也不含真實個案。
const { chromium } = require(process.env.PW || "playwright"), WIN = process.platform === "win32";
const { spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, "../../consult/standalone"), OUT = process.env.OUT || path.join(__dirname, "img");
const T = fs.mkdtempSync(path.join(os.tmpdir(), "yili-shot-")), BIN = path.join(T, "bin"), DATA = path.join(T, "data"), STATE = path.join(T, "s.json");

const A = {
  lines: JSON.stringify({ lines: [
    ["你和主管私下的交流，還和以前一樣，還是開始變少？", "和以前一樣", "開始變少"], ["願意幫你們居中說話的同事，還在幫忙，還是開始退開？", "還在幫忙", "開始退開"],
    ["你最想跟主管說的那句話，還放在心裡，還是已經說出口？", "還放在心裡", "已經說出口"], ["你替兩邊傳話的習慣，還在持續，還是開始停下來？", "還在持續", "開始停下來"],
    ["部門裡等主管定調的做法，還是老樣子，還是開始鬆動？", "還是老樣子", "開始鬆動"], ["公司裡新的溝通方式，還沒有著落，還是已經開始試？", "還沒有著落", "已經開始試"]].map(([q, a, b], line) => ({ line, q, a, b, t: "" })) }),
  ben: "【這一卦在說什麼】兌是兩座相連的湖，水流相通，彼此滋養。大象說「君子以朋友講習」，喜悅來自真誠的交流。\n【對照個案的處境】你很願意溝通，也花了力氣維持和氣，只是表面的和諧，還沒有換來彼此的理解。",
  benread: "【現在的處境】你和主管常常談，卻總覺得沒有談到重點。你在意和諧，所以先顧對方的感受，真正想說的反而留在心裡。卡住的地方不是說得不夠多，而是還沒有一起確認「我們在談同一件事」。\n【諮詢師建議】先肯定個案願意溝通的用心，再陪個案分清楚：哪些是事實，哪些是自己的猜測。",
  hu: "【處境模式】你習慣照顧每個人的感受，先把自己的角色做好，再等對方理解。\n【原文怎麼說】家人卦大象「君子以言有物，而行有恆」：說話有內容，做事有始終。\n【對照個案】你的體貼讓人願意靠近，也容易讓主管以為你沒有意見。\n【要注意的事項】別把「沒有反對」當成「已經同意」。\n【諮詢師建議】請個案回想一次談得順利的經驗，找出當時做對了什麼。",
  bian: "【變爻的轉折】四爻「商兌未寧，介疾有喜」：你停下傳話，先弄清楚界線，心就會安定下來。五爻「孚于剝，有厲」：不再等主管定調，是把信任放回看得見的事實上。\n【行動方向】走向臨卦：主動靠近，也保持分寸。先聽懂對方在意什麼，再說自己的想法。\n【諮詢師建議】陪個案把「想被理解」換成「先一起看清楚」，步調放慢，關係會更穩。",
  sum: JSON.stringify({ ben: ["願意溝通，但還沒談到重點", "顧著和諧，真正的想法留在心裡", "已經停下傳話，是很好的開始"], hu: ["習慣先照顧別人的感受", "體貼是優勢，也容易被看成沒意見", "留意：沒有反對不等於同意"], bian: ["主動靠近，也保持分寸", "先聽懂對方在意什麼", "讓信任落在看得見的事實上"],
    summary: "三個卦連起來看，你一直很努力維持關係，只是把「氣氛和諧」當成了「彼此理解」。過程中，你習慣先照顧別人，於是自己的想法不容易被看見。現在你已經停下替兩邊傳話，也不再等主管先定調，這是把力氣收回來的時候。接下來的方向是「臨」：主動靠近、好好傾聽，同時清楚說出自己的看法。不必急著一次談完，先從一件具體的事開始，讓彼此有共同的基礎，信任就會慢慢長出來。" }),
  deep: "【直接回應】可以主動約，而且適合由你先開口。\n【依據】臨卦四爻「至臨，無咎」：親自靠近、態度真誠，就不容易出差錯。\n【機會與留意】先談一件具體的事，不要一次把累積的感受全部說完。\n【第一步】本週寫下最想和主管確認的一件事，並約 20 分鐘。\n【諮詢師建議】陪個案先練習開場的第一句話。\n【一句話收尾】靠近一點，不必勉強自己。",
};
const pick = [["六爻定義", "lines"], ["「結果總覽」，給諮詢師", "sum"], ["再問了一個問題", "deep"], ["解卦的第 1 段", "benread"], ["請只解讀「本卦", "ben"], ["請解讀「互卦", "hu"], ["請解讀「變卦", "bian"]];

(async () => {
  fs.mkdirSync(BIN); fs.mkdirSync(OUT, { recursive: true });
  const fake = path.join(BIN, WIN ? "claude.js" : "claude"); if (WIN) fs.writeFileSync(path.join(BIN, "claude.cmd"), `@"${process.execPath}" "%~dp0claude.js"\r\n`);
  fs.writeFileSync(fake, `${WIN ? "" : "#!" + process.execPath + "\n"}const A=${JSON.stringify(A)},P=${JSON.stringify(pick)};let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const k=P.find(x=>s.includes(x[0]));process.stdout.write(k?A[k[1]]:"示範文字")});`, { mode: 0o755 });
  const srv = spawn(process.execPath, [path.join(ROOT, "launcher/server.mjs")], { env: { ...process.env, PATH: WIN ? BIN + ";" + process.env.SystemRoot + "\\System32" : BIN + ":/usr/bin:/bin", YILI_NO_OPEN: "1", YILI_STATE_FILE: STATE, YILI_DATA_DIR: DATA, YILI_PORT: "39310" }, stdio: "ignore" });
  const b = await chromium.launch(WIN ? { channel: "chrome" } : {});
  try {
    while (!fs.existsSync(STATE)) await new Promise((r) => setTimeout(r, 50));
    const p = await (await b.newContext({ viewport: { width: 1280, height: 780 }, deviceScaleFactor: 1.5 })).newPage();
    const errors = []; p.on("pageerror", (e) => errors.push(e.message));
    const shot = async (n) => { await p.waitForTimeout(600); await p.screenshot({ path: path.join(OUT, n + ".jpg"), type: "jpeg", quality: 84 }); };
    const top = (sel, d = 150) => p.evaluate(([s, d]) => { const e = [...document.querySelectorAll(s)].find((x) => x.offsetParent), r = document.scrollingElement; let n = e.parentElement; while (n && !(n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; (n || r).scrollTop += e.getBoundingClientRect().top - d; }, [sel, d]);
    await p.goto(JSON.parse(fs.readFileSync(STATE, "utf8")).url); await p.waitForSelector("#yjrHome"); await p.waitForTimeout(1800); await shot("01-home");
    await p.click("#gear"); await shot("02-settings"); await p.click("#sCancel");
    await p.click("#startBtn"); await p.waitForSelector("#yjrNew"); await p.fill("#yjrNew", "A023"); await shot("03-case");
    await Promise.all([p.waitForNavigation(), p.click("#yjrAdd")]); await p.waitForSelector("#cats .chip", { state: "visible" });
    const priv = p.locator("#privOk"); if (await priv.count() && await priv.isVisible()) await priv.click();
    await p.click("#cats .chip >> nth=0"); await p.waitForSelector("#q", { state: "visible" }); await p.fill("#q", "和主管溝通總是各說各話，接下來可以怎麼談？"); await p.waitForTimeout(1700); await top("#q", 330); await shot("04-ask");
    await p.click("#toDraw");
    for (const [k, v] of [["人", "秋"], ["地", "夏"], ["天", "春"]]) { const s = `.layer[data-k="${k}"] .sea[data-s="${v}"]`; await p.waitForSelector(s, { state: "visible" }); if (k === "地") await shot("05-draw"); await p.click(s); await p.waitForTimeout(700); }
    await p.evaluate(() => go("ben")); await p.waitForTimeout(2500); await shot("06-ben");
    await p.evaluate(() => go("aware")); await p.waitForFunction(() => /傳話/.test(document.querySelector("#awbox").innerText));
    await p.click('[data-fit="yes"]'); for (const i of [0, 1, 2, 5]) await p.click(`[data-ans="${i}"][data-v="same"]`);
    for (const [i, t] of [[3, "上週起請兩邊直接談，不再幫忙轉達"], [4, "這個月的例會，大家先提方案再討論"]]) { await p.click(`[data-ans="${i}"][data-v="turn"]`); await p.fill(`[data-fact="${i}"]`, t); }
    await p.evaluate(() => document.activeElement.blur()); await top("#dxL3", 130); await shot("07-lines");
    await p.click("#awNext"); await p.waitForSelector("#dxRev:not([hidden])"); await p.click("#awNext"); await p.waitForSelector(".dxbridge"); await p.waitForTimeout(500); await shot("08-bian");
    await p.click("#awNext"); await p.waitForFunction(() => window.YJ_APP.st && /還沒有一起確認/.test(document.querySelector("#readbox").innerText), null, { timeout: 15000 }); await shot("09-read");
    await p.evaluate(() => [...document.querySelectorAll("#tabs button")].find((x) => /總覽/.test(x.innerText)).click()); await p.waitForFunction(() => /三個卦連起來看/.test(document.body.innerText)); await top(".sm-cols", 190); await shot("10-sum"); await top(".sm-sum", 420); await shot("11-sum2");
    await p.click("#deepBtn"); await p.fill("#deepQ", "我可以主動約主管談嗎？"); await p.click("#deepGo"); await p.waitForFunction(() => /至臨/.test(document.body.innerText)); await shot("12-deep"); await p.click("#deepClose");
    await p.evaluate(() => [...document.querySelectorAll("button")].find((x) => x.offsetParent && x.innerText.includes("匯出諮詢報告")).click()); await shot("13-report");
    await p.waitForTimeout(1600); await p.reload(); await p.waitForSelector("#yjrTop"); await p.waitForTimeout(800); await p.click("#yjrTop"); await p.waitForSelector(".yjr-case");
    const rec = JSON.parse(fs.readFileSync(path.join(DATA, "個案", fs.readdirSync(path.join(DATA, "個案")).find((f) => f.endsWith(".json"))), "utf8")).sessions[0];
    if (rec.mv.join() !== "3,4" || !rec.q || !rec.report.includes(rec.q)) throw new Error("存檔內容不對：" + JSON.stringify([rec.mv, rec.q]));
    await p.evaluate(() => { for (const e of document.querySelectorAll("#yjrModal *")) if (!e.children.length || /紀錄存在這台電腦/.test(e.textContent) && e.tagName === "P") e.innerHTML = e.innerHTML.replace(/(?:\/|[A-Z]:\\)[^<]*yili-shot-[^<]*data/, "C:\\Users\\你的名稱\\易理人生紀錄"); });
    await shot("14-list");
    console.log("頁面錯誤", errors);
  } finally { await b.close(); srv.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
