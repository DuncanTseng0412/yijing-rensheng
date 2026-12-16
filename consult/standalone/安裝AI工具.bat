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
echo.
echo 請選擇要安裝的 AI 工具（擇一即可，之後也可以再裝別的）：
echo   1. ChatGPT（Codex，用 ChatGPT 帳號登入）
echo   2. Gemini（Gemini CLI，用 Google 帳號免費登入）
echo   3. Claude（Claude Code，用 Claude 帳號登入）
echo.
set /p C=請輸入 1、2 或 3，然後按 Enter：
if "%C%"=="1" ( call npm install -g @openai/codex && echo. && echo 接下來會開啟 Codex，請依畫面用 ChatGPT 帳號登入，登入完成後輸入 /quit 離開。 && pause && call codex )
if "%C%"=="2" ( call npm install -g @google/gemini-cli && echo. && echo 接下來會開啟 Gemini CLI，請選擇用 Google 帳號登入，登入完成後輸入 /quit 離開。 && pause && call gemini )
if "%C%"=="3" ( call npm install -g @anthropic-ai/claude-code && echo. && echo 接下來會開啟 Claude Code，請依畫面用 Claude 帳號登入，登入完成後輸入 /exit 離開。 && pause && call claude )
echo.
echo 完成。之後雙擊「啟動易理人生」即可使用。
pause
