@echo off
set "HOSTEXE=%SystemRoot%\System32\conhost.exe"
if exist "%HOSTEXE%" (
  start "" "%HOSTEXE%" powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0launcher\tray.ps1"
) else (
  start "" powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0launcher\tray.ps1"
)
