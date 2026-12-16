# 易理人生．生涯諮詢（下載版）安裝與使用

> 協助生涯諮詢師依《易生涯》的步驟，和個案一起把處境畫成卦，再由 AI 結合《易經》原文寫出解讀與諮詢師建議。
> 卦象是幫助覺察的鏡子，不是命運的定論；所有解讀僅供諮詢參考。

畫面與流程沿用 Muse 版（`consult/muse/`），手機、平板、筆電都能用。AI 不綁任何一家：ChatGPT、Gemini、Claude 都可以，**用你自己的帳號，免費的 Gemini 帳號也行**。

---

## 一、三種用法

| 裝置 | 怎麼開 | AI 解讀 |
|---|---|---|
| 電腦（Windows／Mac） | 雙擊「啟動易理人生」 | 用電腦上已登入的 AI 工具，直接產生 |
| 手機、平板（和電腦同一個 Wi-Fi） | 電腦雙擊「啟動易理人生-手機平板連線」，手機瀏覽器輸入電腦顯示的網址 | 借用那台電腦的 AI 工具，直接產生 |
| 手機、平板（外出） | 用 Claude App 開輝哥提供的 Claude 連結；或在「⚙ 設定」填 AI 金鑰 | 直接產生 |

---

## 二、電腦第一次安裝（約 10 分鐘，只要做一次）

1. **下載程式**：在 GitHub 頁面按「Code → Download ZIP」，解壓縮，打開 `consult/standalone` 資料夾。
2. **安裝 Node.js**：到 <https://nodejs.org/> 下載 LTS 版並安裝（一路按「下一步」）。
3. **安裝一個 AI 工具**（Windows 雙擊「安裝AI工具」，依畫面選擇；擇一即可）：
   | 選項 | 用什麼帳號 | 費用 |
   |---|---|---|
   | ChatGPT（Codex） | ChatGPT 帳號 | 依你的 ChatGPT 方案 |
   | Gemini（Gemini CLI） | Google 帳號 | **有免費額度** |
   | Claude（Claude Code） | Claude 帳號 | 需 Claude 付費方案 |

   安裝完會開啟該工具，請依畫面登入一次，再輸入 `/quit`（Claude Code 為 `/exit`）離開。
   Mac 請在「終端機」輸入其中一行：`npm install -g @openai/codex`、`npm install -g @google/gemini-cli` 或 `npm install -g @anthropic-ai/claude-code`，再輸入 `codex`／`gemini`／`claude` 登入。
4. **開始使用**：雙擊「啟動易理人生」（Mac 為 `.command` 檔），瀏覽器會自動打開。
   第一次可到右上角「⚙ 設定 → AI 來源」確認：選「自動」，下方會列出找到的 AI 工具，可以選要用哪一個。

使用完畢，關閉黑色的啟動視窗即可。

---

## 三、手機、平板

**同一個 Wi-Fi（建議）**
1. 電腦雙擊「啟動易理人生-手機平板連線」。
2. 視窗會顯示類似 `http://192.168.1.5:38420/?t=123456` 的網址，在手機瀏覽器輸入（或在「⚙ 設定」裡看到同樣的網址）。
3. Windows 若跳出防火牆提示，選「允許」私人網路。
4. 配對碼每次啟動都會換新，只有知道配對碼的裝置能使用。

**外出時**
- 用 Claude App 打開輝哥提供的 Claude 連結：用你自己的 Claude 帳號產生解讀（免費帳號也可以），第一次按「允許」。
- 或在「⚙ 設定 → AI 來源」選 ChatGPT、Gemini 或 Claude 金鑰並填入。Gemini 金鑰可在 Google AI Studio 免費申請。金鑰只存在這台裝置。

---

## 四、移除

- **AI 工具**：Windows 雙擊「移除AI工具」選擇要移除的項目；Mac 在終端機輸入 `npm uninstall -g @openai/codex @google/gemini-cli @anthropic-ai/claude-code`。不會刪除你的 ChatGPT、Google、Claude 帳號。
- **易理人生本身**：沒有安裝任何東西，直接刪除整個資料夾即可。
- **瀏覽器裡的設定與進度**：在瀏覽器「清除瀏覽資料」中清除。

---

## 五、常見問題

- **解讀沒有出現，畫面說「還沒有接上 AI」？** 請用「啟動易理人生」開啟（不要直接雙擊 index.html），並確認已安裝、登入一個 AI 工具；或到設定填金鑰。
- **說 AI 工具沒有順利回應？** 多半是還沒登入或額度用完。打開該工具登入一次，再按「重新試一次」。
- **資料會上傳嗎？** 個案代號、主述與卦象只存在你的瀏覽器；產生解讀時，提示詞會交給你自己選用的 AI 服務。易理人生沒有任何網上伺服器，也不收集資料。
- **個案資料**：請用代號，不要輸入可辨識身分的資訊。

---

## 六、給維護者：重新組裝

木子的原始碼在 `consult/muse/client/src`（不修改）。更新後在本資料夾執行：

```
npm install
npm run build   # 產生 dist/（Tailwind 編譯、打包、複製 92 張圖）
npm start       # 啟動本機測試
```

`dist/` 已一併放在 GitHub，諮詢師下載後不需要組裝。
