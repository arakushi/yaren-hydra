@echo off
rem Serves the yaren-hydra folder (so ../taslar is reachable) and opens the piece.
rem Browsers block local textures from file://, so a small local server is needed.
cd /d "%~dp0.."
where python >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:8080/what-remains-v7/?res=preview"
  python -m http.server 8080
  goto :eof
)
where npx >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:8080/what-remains-v7/?res=preview"
  npx --yes http-server -p 8080 -c-1
  goto :eof
)
echo Neither Python nor Node was found. Install one of them, then run this file again.
pause
