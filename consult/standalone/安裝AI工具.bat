@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed. Please install the LTS version from https://nodejs.org/
  echo   then double-click this file again.
  start "" https://nodejs.org/
  pause
  exit /b
)
node launcher\ai-tools.mjs install
pause
