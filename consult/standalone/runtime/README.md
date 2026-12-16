# runtime：內建的 Node.js（Windows）

- `node-win-x64.zip`、`node-win-arm64.zip`：官方 Node.js 22.24.0 的 `node.exe`（OpenJS Foundation 數位簽章已驗證），一般電腦與 ARM 筆電各一份。
- `npm.zip`：npm 10.9.11，用來把 AI 工具安裝到 `runtime/ai`。

第一次雙擊「啟動易理人生」或「安裝AI工具」時，`launcher/runtime.ps1` 會依電腦自動解壓對應的一份到 `runtime/win-x64` 或 `runtime/win-arm64`。
不安裝到系統、不改系統設定；刪除整個易理人生資料夾就全部移除。
Mac 版仍使用電腦上安裝的 Node.js。
