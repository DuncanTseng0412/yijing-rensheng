@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo 這裡可以移除先前安裝的 AI 工具（不會刪除你的 ChatGPT、Google、Claude 帳號）：
echo   1. ChatGPT（Codex）
echo   2. Gemini（Gemini CLI）
echo   3. Claude（Claude Code）
echo   4. 全部移除
echo.
set /p C=請輸入 1、2、3 或 4，然後按 Enter（直接按 Enter 取消）：
if "%C%"=="1" call npm uninstall -g @openai/codex
if "%C%"=="2" call npm uninstall -g @google/gemini-cli
if "%C%"=="3" call npm uninstall -g @anthropic-ai/claude-code
if "%C%"=="4" call npm uninstall -g @openai/codex @google/gemini-cli @anthropic-ai/claude-code
echo.
echo 易理人生本身沒有安裝任何東西：不再使用時，直接刪除整個資料夾即可。
echo 瀏覽器裡的設定與進度，可在瀏覽器「清除瀏覽資料」中清除。
pause
