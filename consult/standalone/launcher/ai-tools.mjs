// 易理人生・安裝／移除 AI 工具（Windows 由右下角圖示的選單、Mac 由「安裝AI工具」「移除AI工具」呼叫）
// 用法：node launcher/ai-tools.mjs install | remove
// 中文選單放在這裡而不是 .bat 裡，因為 Windows 命令視窗讀含中文的 .bat 容易漏行或亂碼。
import { spawnSync } from "node:child_process";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const WIN = process.platform === "win32";
const TOOLS = [
  { key: "1", name: "ChatGPT（Codex，用 ChatGPT 帳號登入）", pkg: "@openai/codex", bin: "codex", quit: "/quit" },
  { key: "2", name: "Gemini（Gemini CLI，只限公司授權；Google 已停止個人帳號使用）", pkg: "@google/gemini-cli", bin: "gemini", quit: "/quit" },
  { key: "3", name: "Claude（Claude Code，用 Claude 付費方案登入，建議）", pkg: "@anthropic-ai/claude-code", bin: "claude", quit: "/exit", login: ["auth", "login"] },
];
const run = (cmd, args) => spawnSync(cmd, args, { stdio: "inherit", shell: WIN }).status === 0;
// Windows 下載包附有 npm：AI 工具裝在易理人生資料夾的 runtime\ai 裡，不裝到系統
const NPM = process.env.YILI_NPM, PREFIX = process.env.YILI_AI_PREFIX;
const npm = (args) => NPM
  ? spawnSync(process.execPath, [NPM, ...args, ...(PREFIX ? ["--prefix", PREFIX] : [])], { stdio: "inherit" }).status === 0
  : run("npm", args);
const mode = process.argv[2] === "remove" ? "remove" : "install";
const rl = readline.createInterface({ input, output });

console.log("");
if (mode === "install") {
  console.log("  請選擇要安裝的 AI 工具（擇一即可，之後也可以再裝別的）：\n");
  for (const t of TOOLS) console.log("    " + t.key + ". " + t.name);
  const a = (await rl.question("\n  請輸入 1、2 或 3，然後按 Enter：")).trim();
  const t = TOOLS.find((x) => x.key === a);
  if (!t) { console.log("\n  沒有選擇，已取消。"); rl.close(); process.exit(0); }
  console.log("\n  正在安裝 " + t.name + "，需要一點時間……\n");
  if (!npm(["install", "-g", t.pkg])) {
    console.log("\n  安裝沒有成功。請確認網路連線，或截圖給輝哥。");
  } else {
    if (t.login) console.log("\n  安裝完成！接下來會打開瀏覽器，請登入你的帳號並按同意，登入完會自動回到這裡。");
    else {
      console.log("\n  安裝完成！接下來會開啟 " + t.bin + "，請依畫面登入帳號。");
      console.log("  登入完成後，輸入 " + t.quit + " 再按 Enter 離開。");
    }
    await rl.question("\n  準備好了請按 Enter：");
    rl.close();
    if (!t.login) run(t.bin, []);
    else if (!run(t.bin, t.login)) { // 登入沒有完成，或舊版沒有這個指令：改開一般畫面
      console.log("\n  登入沒有完成，改用一般畫面。請輸入 /login 按 Enter 登入，完成後輸入 " + t.quit + " 離開。\n");
      run(t.bin, []);
    }
    console.log("\n  完成。回到易理人生的畫面，按「重新試一次」即可使用。");
  }
} else {
  console.log("  這裡可以移除先前安裝的 AI 工具（不會刪除你的 ChatGPT、Google、Claude 帳號）：\n");
  for (const t of TOOLS) console.log("    " + t.key + ". " + t.name);
  console.log("    4. 全部移除");
  const a = (await rl.question("\n  請輸入 1、2、3 或 4，然後按 Enter（直接按 Enter 取消）：")).trim();
  const list = a === "4" ? TOOLS : TOOLS.filter((x) => x.key === a);
  if (!list.length) console.log("\n  已取消。");
  else { npm(["uninstall", "-g", ...list.map((t) => t.pkg)]); console.log("\n  已移除。"); }
  console.log("\n  易理人生本身沒有安裝任何東西：不再使用時，直接刪除整個資料夾即可。");
  console.log("  瀏覽器裡的設定與進度，可在瀏覽器「清除瀏覽資料」中清除。");
}
rl.close();
