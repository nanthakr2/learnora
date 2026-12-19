@echo off
setlocal
cd /d "%~dp0"

echo Starting Study Material Portal...
curl.exe -fsS http://student.localhost:5173/ >nul 2>&1
if not errorlevel 1 goto open
start "Study Portal Servers" /D "%~dp0" cmd /k "npm.cmd run dev"

where curl.exe >nul 2>&1
if errorlevel 1 goto open

:wait
curl.exe -fsS http://student.localhost:5173/ >nul 2>&1
if not errorlevel 1 goto open
timeout /t 1 /nobreak >nul
goto wait

:open
start "" "http://student.localhost:5173/"
endlocal
