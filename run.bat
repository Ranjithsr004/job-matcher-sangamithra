@echo off
setlocal
cd /d "%~dp0"

if not exist "data\logs" mkdir "data\logs"

where node >nul 2>&1
if errorlevel 1 (
  echo [%date% %time%] Node.js was not found in PATH >> "data\logs\scheduler.log"
  exit /b 1
)

echo [%date% %time%] Starting SAP support job matcher >> "data\logs\scheduler.log"
node index.js >> "data\logs\scheduler.log" 2>&1
node telegram.js >> "data\logs\scheduler.log" 2>&1
echo [%date% %time%] Finished with exit code %errorlevel% >> "data\logs\scheduler.log"

