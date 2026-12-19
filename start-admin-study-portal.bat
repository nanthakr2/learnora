@echo off
setlocal
cd /d "%~dp0"

curl.exe -fsS http://admin.localhost:5173/admin-login >nul 2>&1
if not errorlevel 1 goto open

set attempts=0
:wait_for_existing
curl.exe -fsS http://admin.localhost:5173/admin-login >nul 2>&1
if not errorlevel 1 goto open
set /a attempts+=1
if %attempts% geq 10 goto start_servers
timeout /t 1 /nobreak >nul
goto wait_for_existing

:start_servers
echo Starting Study Material Portal servers...
start "Study Portal Servers" /D "%~dp0" cmd /k "npm.cmd run dev"

:wait
curl.exe -fsS http://admin.localhost:5173/admin-login >nul 2>&1
if not errorlevel 1 goto open
timeout /t 1 /nobreak >nul
goto wait

:open
start "" "http://admin.localhost:5173/"
endlocal
