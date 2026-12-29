// 產生 PDF：node docs/快速上手/pdf.cjs <輸出檔>。FONTS 指向含 @fontsource/noto-sans-tc、noto-serif-tc 的資料夾時會用思源字體。
const { chromium } = require(process.env.PW || "playwright"); const path = require("path"), fs = require("fs"), { pathToFileURL } = require("url");
(async () => {
  const b = await chromium.launch(process.platform === "win32" ? { channel: "chrome" } : {}), p = await b.newPage(), F = process.env.FONTS; const src = path.join(__dirname, "快速上手.html"), tmp = path.join(__dirname, ".tmp.html");
  const face = F ? [["YSans", "sans", 400], ["YSans", "sans", 700], ["YSerif", "serif", 700]].flatMap(([n, k, w]) => ["latin", "chinese-traditional"].map((s) => `@font-face{font-family:${n}${s === "latin" ? "L" : ""};font-weight:${w};src:url(${pathToFileURL(path.join(F, `noto-${k}-tc/files/noto-${k}-tc-${s}-${w}-normal.woff2`))})}`)).join("") : "";
  fs.writeFileSync(tmp, fs.readFileSync(src, "utf8").replace("<style>", "<style>" + face).replace(/"YSans"/g, '"YSansL","YSans"').replace(/"YSerif"/g, '"YSerifL","YSerif"'));
  try {
    await p.goto(pathToFileURL(tmp).href); await p.evaluate(() => document.fonts.ready);
    const over = await p.evaluate(() => [...document.querySelectorAll(".pg")].map((g, i) => { const no = document.createElement("div"); no.className = "no"; no.textContent = i ? i + 1 : ""; const e = [...g.children].pop().getBoundingClientRect().bottom - g.getBoundingClientRect().top; g.append(no); return Math.round(e / 1122.5 * 100) + "%"; }));
    console.log("各頁內容高度", over.join(" ")); if (over.some((x) => parseInt(x) > 96)) throw new Error("有頁面內容超出");
    await p.pdf({ path: process.argv[2], preferCSSPageSize: true, printBackground: true });
  } finally { fs.unlinkSync(tmp); await b.close(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
