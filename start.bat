@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Get it at https://nodejs.org & pause & exit /b 1)
start "" http://localhost:8787
node server/node.mjs 8787
pause
