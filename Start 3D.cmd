@echo off
setlocal
cd /d "%~dp0"
title Workshop - 3D
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)" 2>nul
if errorlevel 1 (
 echo Install Node.js 20 or newer from https://nodejs.org/ and reopen this launcher.
 pause
 exit /b 1
)
if not exist "offline\index.html" (
 echo Please extract the whole ZIP first. Then double-click Start 3D.cmd.
 pause
 exit /b 1
)
node "%~dp0workshop-assets.mjs" --key
if errorlevel 1 pause
endlocal
