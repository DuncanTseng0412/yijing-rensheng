# 個案紀錄＋單一「易理人生.bat」Implementation Plan

**Goal:** 個案紀錄存成電腦上的檔案、重開不遺失；Windows 只留一個 .bat，常駐右下角圖示（比照天賦）。
**Architecture:** 本機啟動器新增紀錄存取層與 API（只限本機）；畫面層在 `consult/standalone/src` 另寫一檔，定時比對並自動保存；`legacy.ts` 不改，只在打包時加少量補丁。
**Spec:** `docs/superpowers/specs/2026-12-27-case-records-design.md`

## Global Constraints
- 不改諮詢流程、卦象算法、64 卦文字；Muse 原始碼不動。
- 執行時不加任何套件；Node 18 以上。
- `.bat` 內容只用 ASCII、CRLF；`.ps1` 用 UTF-8 BOM、CRLF（Windows PowerShell 5.1）。
- AI 金鑰不寫入檔案、不進備份。

## Review Focus
- 中文大量內容分段傳送不可亂碼 → Task 1
- 單一檔案毀損時，其他個案仍可讀，且毀損檔不被覆蓋 → Task 1
- 手機（非本機）與偽造 Host 讀取紀錄要被拒絕 → Task 1
- 換個案後，前一位的背景與準備不得留在提示詞 → Task 2
- 存檔失敗時畫面要明說 → Task 2

## Tasks
- [ ] **Task 1 存檔層與 API**：`launcher/records.mjs`（`openStore(dir)`）、`launcher/server.mjs`；測試 `test/records.test.mjs`、`test/server.test.mjs`
- [ ] **Task 2 畫面**：`src/records.js`、`src/records.css`、`src/main.js`、`build.mjs`；測試 `test/e2e.cjs`
- [ ] **Task 3 單一 .bat 與右下角選單**：`易理人生.bat`、`launcher/tray.ps1`、`launcher/ai-tools.ps1`；以 PowerShell 語法剖析檢查
- [ ] **Task 4 說明與版本**：README、CHANGELOG、操作說明、version 1.2.0-beta.1
