@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 這台電腦還沒有安裝 Node.js（18 版以上）。
  echo 請先到 https://nodejs.org/ 下載安裝 LTS 版，裝好後再雙擊一次。
  start "" https://nodejs.org/
  pause
  exit /b
)
echo 正在啟動易理人生（允許同一個 Wi-Fi 的手機、平板連線）。
echo 手機要輸入的網址會顯示在下面。使用完畢關閉這個視窗即可。
node launcher\server.mjs --lan
pause
