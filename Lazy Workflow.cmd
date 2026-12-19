@echo off
setlocal
cd /d "%~dp0"
node -e "const [major,minor]=process.versions.node.split('.').map(Number);if(major < 24 || (major === 24 && minor < 2))process.exit(1)"
if errorlevel 1 (
  echo Please install Node.js 24.2 or later, then open this launcher again.
  pause
  exit /b 1
)
if /i "%~1"=="--smoke-test" (
  node server.mjs --smoke-test
  exit /b
)
node server.mjs
if errorlevel 1 pause
