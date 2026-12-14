@echo off
setlocal
if not exist "%~dp0Binaries\Win64\UnrealEditor-Himmel.dll" (
  echo Build the editor module first with Himmel.ps1 Build
  pause
  exit /b 1
)
powershell.exe -NoProfile -File "%~dp0Himmel.ps1" Editor
if errorlevel 1 pause
