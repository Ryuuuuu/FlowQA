@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 22.13+ is required. https://nodejs.org/
  pause
  exit /b 1
)
if not exist node_modules\playwright-core\package.json (
  call npm.cmd ci --no-audit --no-fund
  if errorlevel 1 goto fail
)
if not exist dist\index.html (
  call npm.cmd run build
  if errorlevel 1 goto fail
)
node server.mjs --open
if not errorlevel 1 exit /b 0
:fail
pause
exit /b 1
